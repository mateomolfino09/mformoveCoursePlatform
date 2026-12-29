import connectDB from '../../../../../config/connectDB';
import User from '../../../../../models/userModel';
import { ObjectId } from 'mongodb';
import { NextResponse } from 'next/server';
import { adminOnlyResponse } from '../../../../../lib/adminApiGuard';

connectDB();
export async function PUT(req,res) {
  const denied = await adminOnlyResponse();
  if (denied) return denied;

  try {
    const { userId, token, productId } = await req.json();
    const user = await User.findOne({
      _id: userId
    });

    
    if(!user){
        return NextResponse.json(
            { error: `No se encontro el usuario` },
            { status: 401 }
          );
    }
    user.productToken.token = token;
    user.productToken.productId = productId;

    await user.save();

    return NextResponse.json(
        { message: `El usuario se actualizo correctamente` },
        { status: 200 }
      );
   
  } catch (err) {
    return NextResponse.json(
      { error: `Algo salio mal ${err}` },
      { status: 401 }
    );
  }
}
