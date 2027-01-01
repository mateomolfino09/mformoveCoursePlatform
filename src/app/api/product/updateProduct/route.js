import connectDB from '../../../../config/connectDB';
import Product from '../../../../models/productModel';
import Users from '../../../../models/userModel';
import { NextResponse } from 'next/server';
import { stripe } from '../../payments/stripe/stripeConfig';
import { resolveInvitacionGrupoWhatsappFromPayload } from '../../../../lib/resolveInvitacionGrupoWhatsapp';
import { normalizeCursoLandingConfig } from '../../../../types/cursoLanding';
import { ensureCursoPreventaPaymentLinks } from '../../../../lib/ensureCursoPreventaPaymentLinks';
import { ensureCursoLanzamientoPaymentLinks } from '../../../../lib/ensureCursoLanzamientoPaymentLinks';
import { ensureCursoSuscripcionPaymentLinks } from '../../../../lib/ensureCursoSuscripcionPaymentLinks';
import { revalidateLinkInBio } from '../../../../lib/revalidateLinkInBio';
import { adminOnlyResponse } from '../../../../lib/adminApiGuard';

connectDB();

// Función auxiliar para subir archivos a Cloudinary
async function uploadToCloudinary(file, folder = 'productos') {
  const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const name = String(file?.name || '').toLowerCase();
  const isPdf = file?.type === 'application/pdf' || name.endsWith('.pdf');
  const resources = isPdf ? ['raw', 'auto', 'image'] : ['image', 'auto', 'raw'];
  let last = {};
  for (const resource of resources) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', 'my_uploads');
    formData.append('folder', folder);
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${cloud}/${resource}/upload`,
      { method: 'POST', body: formData }
    );
    last = await res.json();
    if (last?.secure_url) return last.secure_url;
  }
  throw new Error(last?.error?.message || 'No se pudo subir el archivo');
}

export async function PUT(req) {
  const denied = await adminOnlyResponse();
  if (denied) return denied;

  try {
    if (req.method === 'PUT') {
      const contentType = req.headers.get('content-type') || '';
      let data = {};
      let pdfPresentacion = null;
      let pdfPresentacionUrl = undefined;

      if (contentType.includes('multipart/form-data')) {
        const formData = await req.formData();
        data = JSON.parse(formData.get('data'));
        pdfPresentacion = formData.get('pdfPresentacion');
      } else {
        data = await req.json();
      }

      const {
        productId,
        nombre,
        descripcion,
        tipo,
        precio,
        moneda,
        portada,
        portadaMobile,
        imagenBio,
        imagenes,
        precios,
        fecha,
        ubicacion,
        online,
        linkEvento,
        cupo,
        beneficios,
        aprendizajes,
        paraQuien,
        archivoUrl,
        tipoArchivo,
        descuento,
        userEmail,
        invitacionGrupoWhatsapp,
        grupoWhatsapp,
        cursoConfig,
        esProgramaTransformacional,
        programaTransformacional,
        secuenciaConfig,
        esSuscripcion,
      } = data;

      const invitacionGrupoResolved = resolveInvitacionGrupoWhatsappFromPayload({
        invitacionGrupoWhatsapp,
        grupoWhatsapp,
        cursoConfig,
        programaTransformacional,
      });

      const programaTransformacionalParaGuardar = programaTransformacional
        ? {
            ...programaTransformacional,
            comunidad: {
              ...(programaTransformacional.comunidad || {}),
              ...(invitacionGrupoResolved
                ? { invitacionGrupoWhatsapp: invitacionGrupoResolved }
                : {}),
            },
          }
        : undefined;

      // Validar usuario admin
      let user = await Users.findOne({ email: userEmail });
      if (!user || user.rol !== 'Admin') {
        return NextResponse.json(
          { error: 'Este usuario no tiene permisos para editar productos' },
          { status: 422 }
        );
      }

      // Buscar el producto existente
      const existingProduct = await Product.findById(productId);
      if (!existingProduct) {
        return NextResponse.json(
          { error: 'Producto no encontrado' },
          { status: 404 }
        );
      }

      let cursoConfigParaGuardar =
        tipo === 'curso' && cursoConfig && typeof cursoConfig === 'object'
          ? normalizeCursoLandingConfig(
              {
                ...cursoConfig,
                whatsapp: {
                  ...(cursoConfig.whatsapp || {}),
                  invitacionGrupoWhatsapp:
                    invitacionGrupoResolved ||
                    cursoConfig.whatsapp?.invitacionGrupoWhatsapp ||
                    cursoConfig.whatsapp?.grupoWhatsapp ||
                    '',
                },
              },
              nombre || existingProduct.nombre
            )
          : undefined;

      if (tipo === 'curso' && cursoConfigParaGuardar) {
        const origin =
          req.headers.get('origin') ||
          process.env.NEXT_PUBLIC_APP_URL ||
          process.env.NEXT_PUBLIC_BASE_URL ||
          'http://localhost:3000';

        const resolvedEsSuscripcion = Boolean(esSuscripcion ?? existingProduct.esSuscripcion);
        const productSnapshot = {
          _id: productId,
          nombre: nombre || existingProduct.nombre,
          descripcion: descripcion || existingProduct.descripcion,
          precio: precio ?? existingProduct.precio,
          moneda: moneda || existingProduct.moneda,
          portada: portada || existingProduct.portada,
          esSuscripcion: resolvedEsSuscripcion,
          cursoConfig: cursoConfigParaGuardar,
        };

        let withLinks;
        if (resolvedEsSuscripcion) {
          withLinks = await ensureCursoSuscripcionPaymentLinks(productSnapshot, origin);
        } else {
          withLinks = await ensureCursoLanzamientoPaymentLinks(productSnapshot, origin);
        }
        if (withLinks) {
          cursoConfigParaGuardar = normalizeCursoLandingConfig(
            withLinks,
            nombre || existingProduct.nombre
          );
        }

        if (cursoConfigParaGuardar?.preciosPreventa?.length) {
          const withPreventaLinks = await ensureCursoPreventaPaymentLinks(
            {
              _id: productId,
              nombre: nombre || existingProduct.nombre,
              descripcion: descripcion || existingProduct.descripcion,
              portada: portada || existingProduct.portada,
              cursoConfig: cursoConfigParaGuardar,
            },
            origin
          );
          if (withPreventaLinks) {
            cursoConfigParaGuardar = normalizeCursoLandingConfig(
              withPreventaLinks,
              nombre || existingProduct.nombre
            );
          }
        }
      }

      // Debug: mostrar objeto completo del producto


      // Verificar que el producto tiene stripeProductId si es un evento
      if (tipo === 'evento') {
        
        // Si no tiene stripeProductId pero tiene precios con priceId, intentar extraer el productId del primer priceId
        if (!existingProduct.stripeProductId && existingProduct.precios) {
          const primerPrecio = Object.values(existingProduct.precios).find(precio => precio?.priceId);
          if (primerPrecio?.priceId) {
            try {
              // Extraer el productId del priceId (formato: price_1RxqRBJzWKYFnVw7RU8etLKD)
              const price = await stripe.prices.retrieve(primerPrecio.priceId);
              if (price.product) {
                existingProduct.stripeProductId = price.product;
              }
            } catch (error) {
              console.error('❌ Error extrayendo productId del priceId:', error);
            }
          }
        }
        
        if (!existingProduct.stripeProductId) {
          
          // Crear producto en Stripe desde cero
          const stripeProduct = await stripe.products.create({
            name: existingProduct.nombre,
            description: existingProduct.descripcion,
            images: existingProduct.portada ? [existingProduct.portada] : [],
            metadata: {
              productId: existingProduct._id.toString(),
              tipo: 'evento'
            }
          });
          
          // Asignar el nuevo stripeProductId
          existingProduct.stripeProductId = stripeProduct.id;
          
          // Si se creó un nuevo stripeProductId, forzar la creación de todos los precios
          preciosConLinks = {};
        }
      }

      // Subir PDF de presentación si viene en FormData
      if (
        (tipo === 'evento' || tipo === 'programa_transformacional') &&
        pdfPresentacion &&
        pdfPresentacion instanceof File
      ) {
        pdfPresentacionUrl = await uploadToCloudinary(pdfPresentacion, 'productos/pdfPresentacion');
      }

      // Manejar descuento si se proporciona
      let stripeCouponId = existingProduct.descuento?.stripeCouponId;
      let stripePromotionCodeId = existingProduct.descuento?.stripePromotionCodeId;

      if (descuento && descuento.codigo && descuento.porcentaje) {
        // Si el código de descuento cambió, crear uno nuevo
        if (existingProduct.descuento?.codigo !== descuento.codigo) {
          // Buscar si ya existe un promotion code con ese código
          const existingPromos = await stripe.promotionCodes.list({
            code: descuento.codigo,
            limit: 1
          });
          
          if (existingPromos.data.length > 0) {
            // Ya existe, usar el existente
            stripePromotionCodeId = existingPromos.data[0].id;
            stripeCouponId = existingPromos.data[0].coupon.id;
          } else {
            // Crear cupón nuevo
            const coupon = await stripe.coupons.create({
              percent_off: descuento.porcentaje,
              duration: 'once',
              max_redemptions: descuento.maxUsos || undefined,
              redeem_by: descuento.expiracion ? Math.floor(new Date(descuento.expiracion).getTime() / 1000) : undefined,
              name: `Descuento ${descuento.codigo}`
            });
            stripeCouponId = coupon.id;
            
            // Crear promotion code nuevo
            const promo = await stripe.promotionCodes.create({
              code: descuento.codigo,
              coupon: coupon.id,
              max_redemptions: descuento.maxUsos || undefined,
              expires_at: descuento.expiracion ? Math.floor(new Date(descuento.expiracion).getTime() / 1000) : undefined,
            });
            stripePromotionCodeId = promo.id;
          }
        }
      }
      
      let preciosConLinks = {};
      if (tipo === 'evento' && precios) {
        // Procesar cada tipo de precio
        for (const tipoPrecio of ['earlyBird', 'general', 'lastTickets']) {
          const nuevoPrecio = precios[tipoPrecio];
          const precioExistente = existingProduct.precios?.[tipoPrecio];
          
          if (nuevoPrecio) {
            // Si se creó un nuevo stripeProductId, siempre crear precios nuevos
            const crearPrecioNuevo = !existingProduct.stripeProductId || 
              !precioExistente ||
              Number(nuevoPrecio.price) !== Number(precioExistente.price) ||
              !precioExistente.paymentLink;
            
            if (!crearPrecioNuevo) {
              // Si el precio no cambió, conserva el link y priceId existente
              preciosConLinks[tipoPrecio] = {
                ...nuevoPrecio,
                priceId: precioExistente.priceId,
                paymentLink: precioExistente.paymentLink,
              };
            } else if (nuevoPrecio.price && nuevoPrecio.start && nuevoPrecio.end) {
              // Si el precio cambió o no existe, crear uno nuevo en Stripe
              
              // Verificar que existe stripeProductId
              if (!existingProduct.stripeProductId) {
                console.error('❌ No se encontró stripeProductId para el producto:', existingProduct._id);
                throw new Error('El producto no tiene un ID de Stripe válido.');
              }
              
              // Crear nuevo precio en Stripe
              const stripePrice = await stripe.prices.create({
                unit_amount: Math.round(nuevoPrecio.price * 100),
                currency: moneda.toLowerCase(),
                product: existingProduct.stripeProductId,
                metadata: {
                  tipo: tipoPrecio,
                  start: nuevoPrecio.start,
                  end: nuevoPrecio.end,
                },
              });
              
              // Crear link de pago con URL de success específica para eventos
              const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';
              
              // Crear URL limpia para el nombre del evento
              const cleanEventName = existingProduct.nombre
                .toLowerCase()
                .replace(/[áäâà]/g, 'a')
                .replace(/[éëêè]/g, 'e')
                .replace(/[íïîì]/g, 'i')
                .replace(/[óöôò]/g, 'o')
                .replace(/[úüûù]/g, 'u')
                .replace(/[ñ]/g, 'n')
                .replace(/[^a-z0-9\s-]/g, '') // Remover caracteres especiales
                .replace(/\s+/g, '-') // Reemplazar espacios con guiones
                .replace(/-+/g, '-') // Remover guiones múltiples
                .replace(/^-+|-+$/g, ''); // Remover guiones al inicio y final
              
              const successUrl = `${baseUrl}/eventos/${cleanEventName}/success`;
              
              const paymentLink = await stripe.paymentLinks.create({
                line_items: [
                  {
                    price: stripePrice.id,
                    quantity: 1,
                  },
                ],
                after_completion: {
                  type: 'redirect',
                  redirect: {
                    url: successUrl,
                  },
                },
                metadata: {
                  productId: existingProduct._id.toString()
                }
              });
              
              preciosConLinks[tipoPrecio] = {
                ...nuevoPrecio,
                priceId: stripePrice.id,
                paymentLink: paymentLink.url,
              };
              
            }
          }
        }
      }
      
      // Construir objeto de actualización
      const updateData = {
        nombre,
        // No pisar la descripción existente con un valor vacío/ausente.
        descripcion:
          typeof descripcion === 'string' && descripcion.trim()
            ? descripcion
            : existingProduct.descripcion,
        tipo,
        precio,
        moneda,
        imagenes,
        portada,
        portadaMobile,
        imagenBio:
          imagenBio !== undefined ? imagenBio : existingProduct.imagenBio,
        pdfPresentacionUrl:
          tipo === 'evento' || tipo === 'programa_transformacional'
            ? pdfPresentacionUrl || data.pdfPresentacionUrl || existingProduct.pdfPresentacionUrl
            : existingProduct.pdfPresentacionUrl,
        precios: tipo === 'evento' ? preciosConLinks : undefined,
        fecha: tipo === 'evento' ? fecha : undefined,
        ubicacion: tipo === 'evento' ? ubicacion : undefined,
        online: tipo === 'evento' ? online : undefined,
        linkEvento: tipo === 'evento' ? linkEvento : undefined,
        cupo: tipo === 'evento' ? cupo : undefined,
        beneficios: tipo === 'evento' ? (beneficios || []) : undefined,
        aprendizajes: tipo === 'evento' ? (aprendizajes || []) : undefined,
        paraQuien: tipo === 'evento' ? (paraQuien || []) : undefined,
        archivoUrl: tipo === 'recurso' ? archivoUrl || existingProduct.archivoUrl : existingProduct.archivoUrl,
        tipoArchivo: tipo === 'recurso' ? tipoArchivo || existingProduct.tipoArchivo : existingProduct.tipoArchivo,
        descuento: descuento ? {
          ...descuento,
          stripeCouponId,
          stripePromotionCodeId
        } : undefined,
        invitacionGrupoWhatsapp: invitacionGrupoResolved || undefined,
        cursoConfig: cursoConfigParaGuardar,
        secuenciaConfig: tipo === 'clases_gratuitas_secuenciales' ? secuenciaConfig : undefined,
        esProgramaTransformacional: esProgramaTransformacional ?? undefined,
        programaTransformacional: programaTransformacionalParaGuardar,
        esSuscripcion: tipo === 'curso' ? Boolean(esSuscripcion) : undefined,
        updatedAt: new Date(),
      };

      // Debug: ver el objeto de actualización (solo para eventos)
      if (tipo === 'evento') {
      }

      // Eliminar campos undefined (pero mantener arrays vacíos)
      Object.keys(updateData).forEach(key => {
        if (updateData[key] === undefined) {
          delete updateData[key];
        }
      });

      let updatedProduct = await Product.findByIdAndUpdate(
        productId,
        updateData,
        { new: true }
      );

      if (tipo === 'curso' && cursoConfigParaGuardar && updatedProduct) {
        const { syncCourseClassesFromContenidoModulos } = await import(
          '../../../../lib/syncCourseClasses'
        );
        if (cursoConfigParaGuardar.contenidoModulos?.length) {
          updatedProduct.cursoConfig.contenidoModulos =
            await syncCourseClassesFromContenidoModulos(
              productId,
              cursoConfigParaGuardar.contenidoModulos
            );
        }
        if (invitacionGrupoResolved) {
          updatedProduct.invitacionGrupoWhatsapp = invitacionGrupoResolved;
        }
        updatedProduct.markModified('cursoConfig');
        await updatedProduct.save();
      }

      revalidateLinkInBio();

      return NextResponse.json(
        { message: 'Producto actualizado con éxito', product: updatedProduct },
        { status: 200 }
      );
    }
  } catch (error) {
    console.error('Error updating product:', error);
    return NextResponse.json(
      { error: error.message || 'Error al actualizar el producto' },
      { status: 500 }
    );
  }
} 