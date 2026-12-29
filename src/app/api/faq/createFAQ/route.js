import connectDB from '../../../../config/connectDB';
import FAQs from '../../../../models/faqModel';
import { getCurrentURL } from '../../assets/getCurrentURL';

import { NextResponse } from 'next/server';
import { adminOnlyResponse } from '../../../../lib/adminApiGuard';

connectDB();

export async function POST(req) {
  const denied = await adminOnlyResponse();
  if (denied) return denied;

  const { question, answer } = await req.json();

  try {
    let origin = getCurrentURL();
    if (req.method === 'POST') {
      // Crea y guarda la nueva FAQ en la base de datos
      const newFAQ = await new FAQs({
        question: question,
        answer: answer
      }).save();

      return NextResponse.json(
        { success: true, newFAQ: newFAQ, message: 'FAQ creado con éxito' },
        { status: 200 }
      );
    } else {
      return NextResponse.json(
        { error: 'El método no es POST' },
        { status: 500 }
      );
    }
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 401 });
  }
}
