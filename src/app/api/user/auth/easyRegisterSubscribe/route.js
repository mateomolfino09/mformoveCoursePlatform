import { NextResponse } from 'next/server';
import connectDB from '../../../../../config/connectDB';
import { sendEmail } from '../../../../../helpers/sendEmail';
import Users from '../../../../../models/userModel';
import { applyPendingEscuelaInvitesForUser } from '../../../../../lib/grantEscuelaAccess';
import validateCaptcha from '../../validateCaptcha';
import {validateRecaptcha} from '../../../recaptcha/validate';
import { generatePassword } from '../../../assets/randomPasswordGenerator.ts'
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import absoluteUrl from 'next-absolute-url';
import { serialize } from 'cookie';
import axios from 'axios';
import { generateMd5 } from '../../../helper/generateMd5';
import mailchimp from "@mailchimp/mailchimp_marketing";
import { resolveCountryFromHeaders } from '../../../../../lib/resolveRequestCountry';

connectDB();
mailchimp.setConfig({
  apiKey: process.env.MAILCHIMP_API_KEY,
  server: process.env.MAILCHIMP_API_SERVER,
});

export async function POST(request) {
  try {
    if (request.method === 'POST') {
      const { email, name, gender, country: countryRaw } =
      await request.json();
      const geoCountry = resolveCountryFromHeaders(request);
      const country =
        String(countryRaw || '').trim() || geoCountry.countryLabel || 'Uruguay';
      const MailchimpKey = process.env.MAILCHIMP_API_KEY;
      const MailchimpServer = process.env.MAILCHIMP_API_SERVER;
      const MailchimpNewsletterAudience = process.env.MAILCHIMP_RUTINAS_AUDIENCE_ID;
      const customNewsletterUrl = `https://${MailchimpServer}.api.mailchimp.com/3.0/lists/${MailchimpNewsletterAudience}/members`;

      const user = await Users.findOne({ email: email });

      if (user) {

        const hashedEmail = generateMd5(email)


        const resetToken = jwt.sign({ _id: user._id }, process.env.NEXTAUTH_SECRET, {
          expiresIn: '30d',
        });
  
        user.resetToken = resetToken;
        user.token = resetToken;

        await user.save()


        await mailchimp.lists.setListMember(
          MailchimpNewsletterAudience,
          hashedEmail,
          {
              email_address: email,
              merge_fields: {
                  FNAME: user.name,
                  LNAME: "",
                  TOKEN: `${resetToken}`
                  },
              status_if_new: "subscribed",
              status: "subscribed",
              tags: ["RUTINA", "PLATAFORMA", "mailchimp_ok"],
          }
          );
        await mailchimp.lists.updateListMemberTags(
          MailchimpNewsletterAudience,
          hashedEmail,
          { tags: [{ name: "mailchimp_ok", status: "active" }] }
        );
        if (!user.freeSubscription?.active) {
          user.freeSubscription = { email: user.email, active: true };
          await user.save();
        }

        return NextResponse.json({ error: 'Ya hay una cuenta con este usuario'}, { status: 422 })
      }
       
      const password = generatePassword(16);
      const HashedPassword = await bcrypt.hash(password, 12);

      const newUser = await new Users({
        email: email,
        password: HashedPassword,
        name: name,
        gender: gender,
        country: country
      });

      newUser.validEmail = 'yes';
      newUser.emailToken = undefined;
      newUser.courses = [];

      newUser.notifications.push({
        title: 'Usuario creado',
        message: `¡Te damos la bienvenida a MForMove ${newUser.name}!`,
        status: 'green'
      });

      newUser.admin = {
        active: false,
        coursesAvailable: 3
      };

      const adminUsers = await Users.find({
        rol: 'Admin'
      });
      adminUsers.forEach(async (user) => {
        user.notifications.push({
          title: 'Usuario creado',
          message: `¡Le damos la bienvenida a ${newUser.name} a MForMove!`,
          status: 'green'
        });
        await user.save();
      });

      await newUser.save()
      try {
        await applyPendingEscuelaInvitesForUser(newUser);
      } catch (inviteError) {
        console.error('[easyRegisterSubscribe] invitación Escuela pendiente', inviteError);
      }

      const token = jwt.sign({ _id: newUser._id }, process.env.NEXTAUTH_SECRET, {
        expiresIn: '30d',
      });

      newUser.resetToken = token;
      newUser.token = `${token}`
      await newUser.save()

      // El mail de ingreso lo manda la automatización de Mailchimp (tag mailchimp_ok).
      try {
        const responseNews = await fetch(customNewsletterUrl, {
          method: "POST",
          headers: {
            Authorization: `apikey ${MailchimpKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email_address: email,
            merge_fields: {
                FNAME: name,
                LNAME: "",
                PASSWORD: password,
                TOKEN:  newUser.token
              },
            status: "subscribed",
            vip: false,
            tags: ["PLATAFORMA", "RUTINA", "mailchimp_ok"]
          }),
        });
        if (!responseNews.ok) {
          console.error('Mailchimp subscribe failed', await responseNews.text());
        } else {
          const hashedEmail = generateMd5(email);
          await mailchimp.lists.updateListMemberTags(
            MailchimpNewsletterAudience,
            hashedEmail,
            { tags: [{ name: "mailchimp_ok", status: "active" }] }
          );
          newUser.freeSubscription = {
            email,
            active: true,
          };
          await newUser.save();
        }
      } catch (err) {
        console.error('Mailchimp subscribe error', err);
      }

      newUser.password = null;


      return NextResponse.json({ message: `Te registraste con éxito.`, newUser, token, ok: true }, { status: 200 })
    }
  } catch (error) {
    console.error('easyRegisterSubscribe error', error);
    return NextResponse.json({ error: `Error al enviar el mail. Porfavor vuelva a intentarlo`}, { status: 500 })
  }
};

