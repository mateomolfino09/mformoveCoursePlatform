import { NextRequest, NextResponse } from 'next/server';
import { EmailService, EmailType } from '../../../../services/email/emailService';
import connectDB from '../../../../config/connectDB';
import WeeklyLogbook from '../../../../models/weeklyLogbookModel';
import { buildWelcomeCourseEmailPreviewData } from '../../../../lib/welcomeCourseEmailPreviewData';
import { productionBlockedResponse } from '../../../../lib/adminApiGuard';

/** Primer letra mayúscula, resto minúscula (para nombre en mails del cron). */
function formatFirstName(s: string): string {
  if (!s || typeof s !== 'string') return s || '';
  const t = s.trim();
  if (!t) return t;
  return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
}

// Datos de prueba para publicación Weekly Path (estética Cuerpo autónomo, listos para vista previa)
function buildWeeklyPathTestData(to: string, data?: any, simulatedWeek?: any) {
  const weekNumber = simulatedWeek?.weekNumber ?? data?.weekNumber ?? 3;
  const month = simulatedWeek?.month ?? data?.month ?? 1;
  const year = simulatedWeek?.year ?? data?.year ?? 2025;
  return {
    name: formatFirstName(data?.name ?? 'María'),
    email: to,
    weekNumber,
    month,
    year,
    text: simulatedWeek?.text ?? data?.text ?? 'Esta semana trabajamos la movilidad de cadera y la conexión con la respiración. El audio intro te guía para enfocar la práctica antes de las clases.',
    audioUrl: simulatedWeek?.audioUrl ?? data?.audioUrl ?? '',
    audioTitle: simulatedWeek?.audioTitle ?? data?.audioTitle ?? 'Introducción Semana 3',
    coverImage: simulatedWeek?.coverImage ?? data?.coverImage ?? 'https://res.cloudinary.com/dbeem2avp/image/upload/v1764426772/my_uploads/mails/fondoMoveCrew_2_do594q.png',
    videoDurationSeconds: simulatedWeek?.videoDurationSeconds ?? data?.videoDurationSeconds ?? 324,
    bitacoraLink: data?.bitacoraLink ?? 'https://mateomove.com/ruta-semanal',
    logbookTitle: simulatedWeek?.logbookTitle ?? data?.logbookTitle ?? 'Camino',
    isFirstWeek: data?.isFirstWeek ?? weekNumber === 1,
    // Un solo evento en vivo: Movimiento Online (id 69aa06ebec4d762ea8659f68). Sin duplicar clases en vivo.
    weekContentsDetail: data?.weekContentsDetail ?? (simulatedWeek?.weekContentsDetail as any) ?? [
      { type: 'video', title: 'Movilidad de cadera', description: 'Calentamiento y rango de movimiento.', moduleName: 'Movimiento consciente', dayLabel: 'Martes' },
      { type: 'Clase en vivo', title: 'Movimiento Online', description: 'Clase en vivo por Zoom.', moduleName: 'Cuerpo autónomo', dayLabel: 'Miércoles' },
      { type: 'audio', title: 'Reflexión semanal', description: 'Cierre y consigna para los próximos días.', moduleName: 'Práctica', dayLabel: 'Jueves' },
    ],
  };
}

export async function POST(req: NextRequest) {
  const blocked = productionBlockedResponse();
  if (blocked) return blocked;

  try {
    const body = await req.json();
    const { testEmail, type, subject, data, preview } = body || {};

    const emailService = EmailService.getInstance();

    if (type === EmailType.WELCOME_COURSE) {
      const previewData = buildWelcomeCourseEmailPreviewData({
        ...(data || {}),
        email: data?.email || testEmail || 'preview@example.com',
      });

      if (preview) {
        const html = EmailService.renderTemplate(EmailType.WELCOME_COURSE, previewData);
        return NextResponse.json({
          success: true,
          preview: true,
          to: previewData.email,
          subject: `Te doy la bienvenida a ${previewData.courseName}`,
          html,
        });
      }

      const to = data?.email || testEmail;
      if (!to) {
        return NextResponse.json(
          { success: false, message: 'Email requerido (data.email o testEmail)' },
          { status: 400 }
        );
      }

      const result = await emailService.sendWelcomeCourse({
        ...previewData,
        email: to,
      });

      return NextResponse.json({
        success: result.success,
        message: result.message,
        type: EmailType.WELCOME_COURSE,
        to,
        error: result.error,
      });
    }

    if (preview && type === EmailType.WEEKLY_LOGBOOK_RELEASE) {
      const to = data?.email || testEmail || 'preview@example.com';

      let simulatedWeek: any = null;
      if (data?.simulateFromLogbookId) {
        try {
          await connectDB();
          const logbook = await WeeklyLogbook.findById(data.simulateFromLogbookId).lean();
          if (logbook?.weeklyContents?.length) {
            const now = new Date(); now.setHours(0,0,0,0);
            const sorted = [...logbook.weeklyContents].sort((a:any,b:any)=> new Date(a.publishDate).getTime() - new Date(b.publishDate).getTime());
            simulatedWeek = sorted.find((w:any)=> new Date(w.publishDate).setHours(0,0,0,0) <= now.getTime()) || sorted[0];
            if (simulatedWeek) {
              const firstVideoDay = simulatedWeek.dailyContents?.find((d:any)=> d.visualContent?.type === 'video' && d.visualContent?.videoUrl);
              const firstAudioDay = simulatedWeek.dailyContents?.find((d:any)=> d.audioTextContent?.audioUrl || d.audioTextContent?.text);
              simulatedWeek.coverImage =
                firstVideoDay?.visualContent?.thumbnailUrl ||
                simulatedWeek.thumbnailUrl ||
                simulatedWeek.videoThumbnail ||
                data?.coverImage;
              simulatedWeek.videoDurationSeconds =
                firstVideoDay?.visualContent?.duration ||
                simulatedWeek.videoDuration ||
                data?.videoDurationSeconds ||
                0;
              simulatedWeek.text = simulatedWeek.text || firstAudioDay?.audioTextContent?.text || data?.text;
              simulatedWeek.audioUrl = firstAudioDay?.audioTextContent?.audioUrl || data?.audioUrl;
              simulatedWeek.audioTitle = firstAudioDay?.audioTextContent?.nombre || simulatedWeek.weekTitle || data?.audioTitle;
              simulatedWeek.weekNumber = simulatedWeek.weekNumber || data?.weekNumber;
              simulatedWeek.month = logbook.month;
              simulatedWeek.year = logbook.year;
              simulatedWeek.logbookTitle = logbook.title || data?.logbookTitle;
            }
          }
        } catch (err) {
          console.warn('No se pudo simular desde camino:', err);
        }
      }

      const defaultData = buildWeeklyPathTestData(to, data, simulatedWeek);

      const html = EmailService.renderTemplate(EmailType.WEEKLY_LOGBOOK_RELEASE, defaultData);
      return NextResponse.json({
        success: true,
        preview: true,
        to,
        subject: subject || `El Camino - Semana ${defaultData.weekNumber} está disponible`,
        html
      });
    }

    // Envío directo de template específico (p.ej. camino)
    if (type === EmailType.WEEKLY_LOGBOOK_RELEASE) {
      if (!data?.email && !testEmail) {
        return NextResponse.json(
          { success: false, message: 'Email requerido (data.email o testEmail)' },
          { status: 400 }
        );
      }

      const to = data?.email || testEmail;

      // Opcional: simular desde camino real también en envío (no solo preview)
      let simulatedWeek: any = null;
      if (data?.simulateFromLogbookId) {
        try {
          await connectDB();
          const logbook = await WeeklyLogbook.findById(data.simulateFromLogbookId).lean();
          if (logbook?.weeklyContents?.length) {
            const now = new Date(); now.setHours(0,0,0,0);
            const sorted = [...logbook.weeklyContents].sort((a:any,b:any)=> new Date(a.publishDate).getTime() - new Date(b.publishDate).getTime());
            simulatedWeek = sorted.find((w:any)=> new Date(w.publishDate).setHours(0,0,0,0) <= now.getTime()) || sorted[0];
            if (simulatedWeek) {
              const firstVideoDay = simulatedWeek.dailyContents?.find((d:any)=> d.visualContent?.type === 'video' && d.visualContent?.videoUrl);
              const firstAudioDay = simulatedWeek.dailyContents?.find((d:any)=> d.audioTextContent?.audioUrl || d.audioTextContent?.text);
              simulatedWeek.coverImage =
                firstVideoDay?.visualContent?.thumbnailUrl ||
                simulatedWeek.thumbnailUrl ||
                simulatedWeek.videoThumbnail ||
                data?.coverImage;
              simulatedWeek.videoDurationSeconds =
                firstVideoDay?.visualContent?.duration ||
                simulatedWeek.videoDuration ||
                data?.videoDurationSeconds ||
                0;
              simulatedWeek.text = simulatedWeek.text || firstAudioDay?.audioTextContent?.text || data?.text;
              simulatedWeek.audioUrl = firstAudioDay?.audioTextContent?.audioUrl || data?.audioUrl;
              simulatedWeek.audioTitle = firstAudioDay?.audioTextContent?.nombre || simulatedWeek.weekTitle || data?.audioTitle;
              simulatedWeek.weekNumber = simulatedWeek.weekNumber || data?.weekNumber;
              simulatedWeek.month = logbook.month;
              simulatedWeek.year = logbook.year;
              simulatedWeek.logbookTitle = logbook.title || data?.logbookTitle;
            }
          }
        } catch (err) {
          console.warn('No se pudo simular desde camino (send):', err);
        }
      }

      const defaultData = buildWeeklyPathTestData(to, data, simulatedWeek);

      try {
        const result = await emailService.sendEmail({
          type: EmailType.WEEKLY_LOGBOOK_RELEASE,
          to,
          subject: subject || `El Camino - Semana ${defaultData.weekNumber} está disponible`,
          data: defaultData
        });

        return NextResponse.json({
          success: result.success,
          message: result.message,
          type: 'WEEKLY_LOGBOOK_RELEASE',
          to
        });
      } catch (error: any) {
        return NextResponse.json(
          { success: false, message: 'Error enviando WEEKLY_LOGBOOK_RELEASE', error: error?.message },
          { status: 500 }
        );
      }
    }

    // Envío directo de template recordatorio clase en vivo 1h (Zoom)
    if (type === EmailType.MOVE_CREW_EVENT_REMINDER) {
      if (!data?.email && !testEmail) {
        return NextResponse.json(
          { success: false, message: 'Email requerido (data.email o testEmail)' },
          { status: 400 }
        );
      }
      const to = data?.email || testEmail;
      const eventData = {
        name: formatFirstName(data?.name ?? 'María'),
        eventTitle: data?.eventTitle ?? 'Movimiento Online',
        eventDateFormatted: data?.eventDateFormatted ?? 'Martes, 28 de enero',
        eventTime: data?.eventTime ?? '18:00 (hora Uruguay)',
        eventDescription: data?.eventDescription ?? 'Una hora de práctica guiada en vivo por Zoom.',
        zoomLink: data?.zoomLink ?? 'https://zoom.us/j/ejemplo'
      };
      try {
        const result = await emailService.sendEmail({
          type: EmailType.MOVE_CREW_EVENT_REMINDER,
          to,
          subject: subject || 'Te recuerdo - clase en Martes, 28 de enero',
          data: eventData
        });
        return NextResponse.json({
          success: result.success,
          message: result.message,
          type: 'MOVE_CREW_EVENT_REMINDER',
          to
        });
      } catch (error: any) {
        return NextResponse.json(
          { success: false, message: 'Error enviando MOVE_CREW_EVENT_REMINDER', error: error?.message },
          { status: 500 }
        );
      }
    }

    // Envío directo de template recordatorio 15 min antes (Zoom)
    if (type === EmailType.MOVE_CREW_EVENT_REMINDER_15M) {
      if (!data?.email && !testEmail) {
        return NextResponse.json(
          { success: false, message: 'Email requerido (data.email o testEmail)' },
          { status: 400 }
        );
      }
      const to = data?.email || testEmail;
      const eventData15 = {
        name: formatFirstName(data?.name ?? 'María'),
        eventTitle: data?.eventTitle ?? 'Movimiento Online',
        eventDateFormatted: data?.eventDateFormatted ?? 'Martes, 28 de enero',
        eventTime: data?.eventTime ?? '18:00 (hora Uruguay)',
        eventDescription: data?.eventDescription ?? '',
        zoomLink: data?.zoomLink ?? 'https://zoom.us/j/ejemplo'
      };
      try {
        const result = await emailService.sendEmail({
          type: EmailType.MOVE_CREW_EVENT_REMINDER_15M,
          to,
          subject: subject || 'Estamos por empezar - Movimiento Online',
          data: eventData15
        });
        return NextResponse.json({
          success: result.success,
          message: result.message,
          type: 'MOVE_CREW_EVENT_REMINDER_15M',
          to
        });
      } catch (error: any) {
        return NextResponse.json(
          { success: false, message: 'Error enviando MOVE_CREW_EVENT_REMINDER_15M', error: error?.message },
          { status: 500 }
        );
      }
    }

    if (!testEmail) {
      return NextResponse.json(
        { success: false, message: 'Email de prueba requerido' },
        { status: 400 }
      );
    }

    const results: any[] = [];

    // Test email de bienvenida de membresía
    try {
      const result = await emailService.sendWelcomeMembership({
        email: testEmail,
        name: 'Usuario de Prueba',
        dashboardUrl: 'https://mateomove.com/biblioteca',
        telegramInviteUrl: process.env.NEXT_PUBLIC_WHATSAPP_GROUP_LINK || 'https://chat.whatsapp.com/LgVResfArGjIn9qByXXUSo',
        whatsappInviteUrl: process.env.NEXT_PUBLIC_WHATSAPP_GROUP_LINK || 'https://chat.whatsapp.com/LgVResfArGjIn9qByXXUSo'
      });
      results.push({
        emailType: 'WELCOME_MEMBERSHIP',
        success: result.success,
        message: result.message,
        error: result.error
      });
    } catch (error: any) {
      results.push({
        emailType: 'WELCOME_MEMBERSHIP',
        success: false,
        message: 'Error al enviar',
        error: error.message
      });
    }

    // Test email de notificación de admin
    try {
      const result = await emailService.sendAdminMembershipNotification({
        userName: 'Usuario de Prueba',
        userEmail: testEmail,
        userId: 'test123',
        planName: 'Cuerpo autónomo Trimestral',
        subscriptionId: 'sub_test123',
        activationDate: new Date().toLocaleDateString('es-ES', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }),
        adminUrl: 'https://mateomove.com/admin'
      }, testEmail); // Enviar al email de prueba también para ver el template
      results.push({
        emailType: 'ADMIN_MEMBERSHIP_NOTIFICATION',
        success: result.success,
        message: result.message,
        error: result.error
      });
    } catch (error: any) {
      results.push({
        emailType: 'ADMIN_MEMBERSHIP_NOTIFICATION',
        success: false,
        message: 'Error al enviar',
        error: error.message
      });
    }

    // Test email de cancelación de suscripción
    try {
      const result = await emailService.sendSubscriptionCancelled({
        email: testEmail,
        name: 'Usuario de Prueba',
        planName: 'Cuerpo autónomo Trimestral',
        cancellationDate: new Date().toLocaleDateString('es-ES', {
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        }),
        accessUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString('es-ES', {
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        }),
        feedbackUrl: `https://mateomove.com/contacto?reason=cancellation&email=${encodeURIComponent(testEmail)}`,
        reactivateUrl: 'https://mateomove.com/cuerpo-autonomo'
      });
      results.push({
        emailType: 'SUBSCRIPTION_CANCELLED',
        success: result.success,
        message: result.message,
        error: result.error
      });
    } catch (error: any) {
      results.push({
        emailType: 'SUBSCRIPTION_CANCELLED',
        success: false,
        message: 'Error al enviar',
        error: error.message
      });
    }

    // Test email de pago fallido
    try {
      const result = await emailService.sendPaymentFailed({
        email: testEmail,
        name: 'Usuario de Prueba',
        productName: 'Cuerpo autónomo Trimestral',
        amount: '29.99',
        paymentDate: new Date().toLocaleDateString('es-ES', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }),
        errorMessage: 'Tarjeta rechazada. Por favor, verifica tu método de pago.',
        retryUrl: 'https://mateomove.com/cuerpo-autonomo',
        feedbackUrl: `https://mateomove.com/contacto?reason=payment&email=${encodeURIComponent(testEmail)}`
      });
      results.push({
        emailType: 'PAYMENT_FAILED',
        success: result.success,
        message: result.message,
        error: result.error
      });
    } catch (error: any) {
      results.push({
        emailType: 'PAYMENT_FAILED',
        success: false,
        message: 'Error al enviar',
        error: error.message
      });
    }

    // Test email de notificación de cancelación al admin
    try {
      const result = await emailService.sendAdminSubscriptionCancelled({
        userName: 'Usuario de Prueba',
        userEmail: testEmail,
        userId: 'test-user-123',
        planName: 'Cuerpo autónomo Trimestral',
        subscriptionId: 'sub_test_cancelled_123',
        cancellationDate: new Date().toLocaleDateString('es-ES', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }),
        accessUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString('es-ES', {
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        }),
        adminUrl: 'https://mateomove.com/admin'
      }, testEmail); // Enviar al email de prueba también para ver el template
      results.push({
        emailType: 'ADMIN_SUBSCRIPTION_CANCELLED',
        success: result.success,
        message: result.message,
        error: result.error
      });
    } catch (error: any) {
      results.push({
        emailType: 'ADMIN_SUBSCRIPTION_CANCELLED',
        success: false,
        message: 'Error al enviar',
        error: error.message
      });
    }

    // Test email de notificación de pago fallido al admin
    try {
      const result = await emailService.sendAdminPaymentFailed({
        userName: 'Usuario de Prueba',
        userEmail: testEmail,
        userId: 'test-user-123',
        planName: 'Cuerpo autónomo Trimestral',
        productName: 'Cuerpo autónomo Trimestral',
        amount: '29.99',
        paymentDate: new Date().toLocaleDateString('es-ES', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }),
        errorMessage: 'Tarjeta rechazada. Fondos insuficientes.',
        subscriptionId: 'sub_test_failed_123',
        invoiceId: 'in_test_failed_123',
        adminUrl: 'https://mateomove.com/admin'
      }, testEmail); // Enviar al email de prueba también para ver el template
      results.push({
        emailType: 'ADMIN_PAYMENT_FAILED',
        success: result.success,
        message: result.message,
        error: result.error
      });
    } catch (error: any) {
      results.push({
        emailType: 'ADMIN_PAYMENT_FAILED',
        success: false,
        message: 'Error al enviar',
        error: error.message
      });
    }

    // Test mail inicial del martes (contenidos de la semana) - 1 de 3 mails del cron
    try {
      const defaultData = buildWeeklyPathTestData(testEmail, { name: 'Usuario de Prueba' });
      const result = await emailService.sendEmail({
        type: EmailType.WEEKLY_LOGBOOK_RELEASE,
        to: testEmail,
        subject: `Semana ${defaultData.weekNumber} del Camino - lista para vos`,
        data: defaultData
      });
      results.push({
        emailType: 'WEEKLY_LOGBOOK_RELEASE',
        success: result.success,
        message: result.message,
        error: result.error
      });
    } catch (error: any) {
      results.push({
        emailType: 'WEEKLY_LOGBOOK_RELEASE',
        success: false,
        message: 'Error al enviar',
        error: error.message
      });
    }

    // Test mail recordatorio 1h antes (Zoom) - 2 de 3 mails del cron
    try {
      const result = await emailService.sendEmail({
        type: EmailType.MOVE_CREW_EVENT_REMINDER,
        to: testEmail,
        subject: 'Te recuerdo - clase en Martes, 28 de enero',
        data: {
          name: formatFirstName('Usuario de Prueba'),
          eventTitle: 'Movimiento Online',
          eventDateFormatted: 'Martes, 28 de enero',
          eventTime: '18:00 (hora Uruguay)',
          eventDescription: 'Una hora de práctica guiada en vivo por Zoom.',
          zoomLink: 'https://zoom.us/j/ejemplo'
        }
      });
      results.push({
        emailType: 'MOVE_CREW_EVENT_REMINDER',
        success: result.success,
        message: result.message,
        error: result.error
      });
    } catch (error: any) {
      results.push({
        emailType: 'MOVE_CREW_EVENT_REMINDER',
        success: false,
        message: 'Error al enviar',
        error: error.message
      });
    }

    // Test mail recordatorio 15 min antes (Zoom) - 3 de 3 mails del cron
    try {
      const result = await emailService.sendEmail({
        type: EmailType.MOVE_CREW_EVENT_REMINDER_15M,
        to: testEmail,
        subject: 'Estamos por empezar - Movimiento Online',
        data: {
          name: formatFirstName('Usuario de Prueba'),
          eventTitle: 'Movimiento Online',
          eventDateFormatted: 'Martes, 28 de enero',
          eventTime: '18:00 (hora Uruguay)',
          eventDescription: '',
          zoomLink: 'https://zoom.us/j/ejemplo'
        }
      });
      results.push({
        emailType: 'MOVE_CREW_EVENT_REMINDER_15M',
        success: result.success,
        message: result.message,
        error: result.error
      });
    } catch (error: any) {
      results.push({
        emailType: 'MOVE_CREW_EVENT_REMINDER_15M',
        success: false,
        message: 'Error al enviar',
        error: error.message
      });
    }

    const successCount = results.filter(r => r.success).length;
    const totalCount = results.length;

    return NextResponse.json({
      success: true,
      message: `Se enviaron ${successCount} de ${totalCount} emails de prueba a ${testEmail}`,
      results
    });
  } catch (error: any) {
    console.error('Error en test de emails:', error);
    return NextResponse.json(
      { success: false, message: 'Error al procesar la solicitud', error: error.message },
      { status: 500 }
    );
  }
}

