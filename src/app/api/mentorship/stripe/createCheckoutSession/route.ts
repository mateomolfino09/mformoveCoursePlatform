import { NextRequest, NextResponse } from 'next/server';
import { stripe } from '../../../payments/stripe/stripeConfig';
import { resolveMentorshipPaymentOrigin } from '../../../../../lib/resolveMentorshipPaymentOrigin';
import connectDB from '../../../../../config/connectDB';
import MentorshipPlan from '../../../../../models/mentorshipPlanModel';
import User from '../../../../../models/userModel';
import { userHasCuerpoAutonomo } from '../../../../../lib/userHasCuerpoAutonomo';
import {
  resolveCuerpoAutonomoDiscountFromPlan,
  type MentorshipCuerpoAutonomoDiscount,
} from '../../../../../lib/ensureMentorshipCuerpoAutonomoDiscount';
import type { MentorshipBillingInterval } from '../../../../../lib/mentorshipPricing';
import {
  isPersonalizadaEnVivoPlan,
  LIVE_MENTORSHIP_CHECKOUT_ERROR,
} from '../../../../../lib/mentorshipLiveOffer';

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const body = await request.json();
    const { planId, userEmail, interval } = body;

    const plan = await MentorshipPlan.findById(planId);
    const priceObj = plan?.prices?.find((p: { interval: string }) => p.interval === interval);
    if (!priceObj) {
      return NextResponse.json(
        { error: 'No se encontró el precio para el intervalo seleccionado' },
        { status: 400 },
      );
    }

    if (!plan) {
      return NextResponse.json({ error: 'Plan de mentoría no encontrado' }, { status: 404 });
    }

    const user = await User.findOne({ email: userEmail }).select(
      'email cursosAdquiridos rol',
    );

    if (!user) {
      return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });
    }

    if (!plan.active) {
      return NextResponse.json({ error: 'Plan no disponible' }, { status: 400 });
    }

    if (isPersonalizadaEnVivoPlan(plan)) {
      return NextResponse.json({ error: LIVE_MENTORSHIP_CHECKOUT_ERROR }, { status: 400 });
    }

    const origin = resolveMentorshipPaymentOrigin(request);
    const successUrl = new URL(`${origin}/mentoria/exito`);
    successUrl.searchParams.append('external_id', user._id.toString());
    successUrl.searchParams.append('plan_id', planId);
    successUrl.searchParams.append('interval', interval);
    successUrl.searchParams.append('provider', 'stripe');
    successUrl.searchParams.append('session_id', '{CHECKOUT_SESSION_ID}');

    const elegible = await userHasCuerpoAutonomo(user);
    const applied =
      elegible
        ? resolveCuerpoAutonomoDiscountFromPlan(
            plan.descuentoCuerpoAutonomo as MentorshipCuerpoAutonomoDiscount | undefined,
            interval as MentorshipBillingInterval,
          )
        : null;

    const sessionParams: any = {
      payment_method_types: ['card'],
      line_items: [
        {
          price: priceObj.stripePriceId,
          quantity: 1,
        },
      ],
      mode: 'subscription',
      success_url: successUrl.toString(),
      cancel_url: `${origin}/mentoria`,
      customer_email: userEmail,
      allow_promotion_codes: !applied?.stripeCouponId,
      metadata: {
        email: userEmail,
        planId: planId,
        planName: plan.name,
        planLevel: plan.level,
        interval: interval,
        type: 'mentorship',
        ...(applied
          ? {
              discountCode: applied.code,
              discountPercent: String(applied.percent),
              from: 'cuerpo-autonomo',
            }
          : {}),
      },
      subscription_data: {
        metadata: {
          planId: planId,
          planName: plan.name,
          planLevel: plan.level,
          interval: interval,
          type: 'mentorship',
          ...(applied
            ? {
                discountCode: applied.code,
                discountPercent: String(applied.percent),
                from: 'cuerpo-autonomo',
              }
            : {}),
        },
      },
      ...(applied?.stripeCouponId
        ? { discounts: [{ coupon: applied.stripeCouponId }] }
        : {}),
    };

    const session = await stripe.checkout.sessions.create(sessionParams);

    return NextResponse.json({
      url: session.url,
      sessionId: session.id,
      success: true,
    });
  } catch (error) {
    console.error('Error creando sesión de checkout de mentoría:', error);
    return NextResponse.json(
      {
        error: 'Error interno del servidor',
        details: error instanceof Error ? error.message : 'Error desconocido',
      },
      { status: 500 },
    );
  }
}
