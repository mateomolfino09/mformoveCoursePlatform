import { NextResponse } from 'next/server';
import connectDB from '../../../../../config/connectDB';
import IndividualClass from '../../../../../models/individualClassModel';
import { adminOnlyResponse } from '../../../../../lib/adminApiGuard';

connectDB();
export async function DELETE(req) {
  const denied = await adminOnlyResponse();
  if (denied) return denied;

  try {
    if (req.method === 'DELETE') {
        const {
        claseId
        } = await req.json(); 
        const indexClass = req.url.lastIndexOf('/');
        const id = req.url.substr(indexClass + 1)
    
        const clase = await IndividualClass.findOne({ id: claseId });

      const index = clase.atachedFiles.findIndex((file) => file.id === id)

      clase.atachedFiles.splice(index, 1)
      await clase.save()
      return NextResponse.json({ clase: clase, success: false }, { status: 200 })
    }
  } catch (error) {
    return NextResponse.json({ error: error, success: false }, { status: 404 })
  }
}
