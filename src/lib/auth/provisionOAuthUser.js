import jwt from 'jsonwebtoken';
import mailchimp from '@mailchimp/mailchimp_marketing';
import connectDB from '../../config/connectDB';
import Users from '../../models/userModel';
import { generateMd5 } from '../../app/api/helper/generateMd5';
import { applyPendingEscuelaInvitesForUser } from '../grantEscuelaAccess';

const APPLE_PRIVATE_RELAY_DOMAIN = '@privaterelay.appleid.com';

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function displayName(name, email) {
  const trimmed = String(name || '')
    .replace(/\bnull\b/gi, '')
    .replace(/\bundefined\b/gi, '')
    .trim();
  if (trimmed) return trimmed;
  const local = String(email || '').split('@')[0] || 'Usuario';
  const pretty = local.replace(/[._+-]+/g, ' ').trim();
  return pretty || 'Usuario';
}

function isApplePrivateRelay(email) {
  return String(email || '').toLowerCase().endsWith(APPLE_PRIVATE_RELAY_DOMAIN);
}

function linkProvider(user, provider, providerAccountId) {
  if (!provider || !providerAccountId) return;
  const accounts = Array.isArray(user.oauthAccounts) ? user.oauthAccounts : [];
  const already = accounts.some(
    (account) => account.provider === provider && account.providerAccountId === providerAccountId
  );
  if (!already) {
    user.oauthAccounts = [...accounts, { provider, providerAccountId: String(providerAccountId) }];
  }
}

async function issuePlatformToken(user) {
  const token = jwt.sign({ userId: user._id }, process.env.NEXTAUTH_SECRET, {
    expiresIn: '30d',
  });
  user.token = token;
  await user.save();
  return token;
}

async function notifyAdmins(name) {
  const adminUsers = await Users.find({ rol: 'Admin' });
  await Promise.all(
    adminUsers.map(async (admin) => {
      try {
        admin.notifications.push({
          title: 'Usuario creado',
          message: `¡Le damos la bienvenida a ${name} a MForMove!`,
          status: 'green',
        });
        await admin.save();
      } catch (error) {
        console.error('oauth admin notify', error);
      }
    })
  );
}

async function findByEmail(email) {
  return Users.findOne({
    email: { $regex: `^${escapeRegex(email)}$`, $options: 'i' },
  });
}

/** Alta en Mailchimp sin contraseña. El ingreso con email se resuelve con "Olvidé mi contraseña". */
async function subscribeNewUserToMailchimp({ email, name, token }) {
  const apiKey = process.env.MAILCHIMP_API_KEY;
  const server = process.env.MAILCHIMP_API_SERVER;
  const audience = process.env.MAILCHIMP_RUTINAS_AUDIENCE_ID;
  if (!apiKey || !server || !audience) return false;

  mailchimp.setConfig({ apiKey, server });
  const url = `https://${server}.api.mailchimp.com/3.0/lists/${audience}/members`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `apikey ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email_address: email,
        merge_fields: {
          FNAME: name,
          LNAME: '',
          TOKEN: token,
        },
        status: 'subscribed',
        vip: false,
        tags: ['PLATAFORMA', 'RUTINA', 'mailchimp_ok'],
      }),
    });

    if (!response.ok) {
      console.error('Mailchimp subscribe failed', await response.text());
      return false;
    }

    await mailchimp.lists.updateListMemberTags(audience, generateMd5(email), {
      tags: [{ name: 'mailchimp_ok', status: 'active' }],
    });
    return true;
  } catch (error) {
    console.error('Mailchimp subscribe error', error);
    return false;
  }
}

async function signInExisting(user, { name, provider, providerAccountId, country, emailVerified }) {
  linkProvider(user, provider, providerAccountId);
  if (!user.name) user.name = displayName(name, user.email);
  if (!user.country) user.country = country || 'Uruguay';
  if (emailVerified && user.validEmail !== 'yes') user.validEmail = 'yes';
  await issuePlatformToken(user);
  try {
    await applyPendingEscuelaInvitesForUser(user);
  } catch (inviteError) {
    console.error('[oauth] invitación Escuela pendiente', inviteError);
  }
  return { ok: true, isNew: false, userId: String(user._id), email: user.email };
}

/**
 * Crea o reingresa un usuario de plataforma desde Google o Apple, sin contraseña.
 * Una cuenta ya existente se vincula por email solo si el proveedor lo verificó.
 * El correo oculto de Apple se reconoce por el sub, no por el email.
 */
export async function provisionOAuthPlatformUser({
  email,
  name,
  provider,
  providerAccountId,
  emailVerified,
  country,
}) {
  await connectDB();

  const normalizedEmail = String(email || '').trim().toLowerCase();
  const privateRelay = provider === 'apple' && isApplePrivateRelay(normalizedEmail);
  const verified = emailVerified === true;

  if (providerAccountId) {
    const byProvider = await Users.findOne({
      oauthAccounts: { $elemMatch: { provider, providerAccountId: String(providerAccountId) } },
    });
    if (byProvider) {
      return signInExisting(byProvider, {
        name,
        provider,
        providerAccountId,
        country,
        emailVerified: verified,
      });
    }
  }

  if (!privateRelay && normalizedEmail && verified) {
    const byEmail = await findByEmail(normalizedEmail);
    if (byEmail) {
      return signInExisting(byEmail, {
        name,
        provider,
        providerAccountId,
        country,
        emailVerified: true,
      });
    }
  }

  if (!normalizedEmail) {
    return {
      ok: false,
      code: 'SinEmail',
      error: 'El proveedor no compartió un email.',
    };
  }

  if (privateRelay && !providerAccountId) {
    return {
      ok: false,
      code: 'SinEmail',
      error: 'Apple no devolvió el id de la cuenta.',
    };
  }

  if (!privateRelay && !verified) {
    return {
      ok: false,
      code: 'EmailNoVerificado',
      error: 'El proveedor no verificó el email.',
    };
  }

  if (normalizedEmail.length < 10) {
    return {
      ok: false,
      code: 'EmailCorto',
      error: 'El email es demasiado corto.',
    };
  }

  const resolvedName = displayName(name, normalizedEmail);
  const newUser = new Users({
    email: normalizedEmail,
    name: resolvedName,
    gender: '',
    country: country || 'Uruguay',
    validEmail: 'yes',
    rol: 'User',
    oauthAccounts: providerAccountId
      ? [{ provider, providerAccountId: String(providerAccountId) }]
      : [],
    admin: { active: false, coursesAvailable: 3 },
    notifications: [
      {
        title: 'Usuario creado',
        message: `¡Te damos la bienvenida a MForMove ${resolvedName}!`,
        status: 'green',
      },
    ],
  });

  try {
    await newUser.save();
  } catch (error) {
    if (error?.code === 11000 && !privateRelay && verified) {
      const existing = await findByEmail(normalizedEmail);
      if (existing) {
        return signInExisting(existing, {
          name,
          provider,
          providerAccountId,
          country,
          emailVerified: true,
        });
      }
    }
    if (error?.code === 11000 && privateRelay) {
      return {
        ok: false,
        code: 'RelayEnUso',
        error: 'Ese correo oculto de Apple no se puede vincular por email.',
      };
    }
    throw error;
  }

  const token = await issuePlatformToken(newUser);
  const mailed = await subscribeNewUserToMailchimp({
    email: normalizedEmail,
    name: resolvedName,
    token,
  });
  if (mailed) {
    newUser.freeSubscription = { email: normalizedEmail, active: true };
    await newUser.save();
  }
  await notifyAdmins(resolvedName);
  try {
    await applyPendingEscuelaInvitesForUser(newUser);
  } catch (inviteError) {
    console.error('[oauth] invitación Escuela pendiente', inviteError);
  }

  return { ok: true, isNew: true, userId: String(newUser._id), email: newUser.email };
}
