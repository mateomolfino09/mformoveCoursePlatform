'use client';

import Head from 'next/head';
import AdmimDashboardLayout from '../../AdmimDashboardLayout';
import React, { useEffect, useRef, useState } from 'react';
import { ProductDB } from '../../../../typings';
import { PencilIcon, TrashIcon } from '@heroicons/react/24/outline';
import Cookies from 'js-cookie';
import { useSearchParams } from 'next/navigation';
import { useRouter } from 'next13-progressbar';
import { useAuth } from '../../../hooks/useAuth';
import DeleteProduct from './DeleteProduct';
import { toast } from '../../../hooks/useToast';
import endpoints from '../../../services/api';
import Link from 'next/link';
import { PlusCircleIcon } from '@heroicons/react/24/outline';
import { CldImage } from 'next-cloudinary';
import InfoModal from '../../InfoModal';
import InfoModalSection from '../../InfoModalSection';
import InfoModalField from '../../InfoModalField';
import CursoProductDetails from './CursoProductDetails';

// Función para formatear fechas
const formatDate = (dateInput: string | Date) => {
  try {
    const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
    return date.toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (error) {
    return String(dateInput); // Si hay error, devolver la fecha original como string
  }
};



interface Props {
    products: ProductDB[];
  }

const AllProducts = ({ products }: Props) => {

  

    let [isOpenDelete, setIsOpenDelete] = useState(false);
    const [elementos, setElementos] = useState<ProductDB[]>([]);
    const [productSelected, setProductSelected] = useState<ProductDB | null>(null);
    const router = useRouter();
    const searchParams = useSearchParams();
    const auth = useAuth();
    let [isOpen, setIsOpen] = useState(false);
    const [showInfoModal, setShowInfoModal] = useState(false);
    const [infoProduct, setInfoProduct] = useState<ProductDB | null>(null);
    const [isOpenInfo, setIsOpenInfo] = useState(false);
    const [highlightedProductId, setHighlightedProductId] = useState<string | null>(null);
    const [editingId, setEditingId] = useState<string | null>(null);
    const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});
    const hasFocusedCreatedProduct = useRef(false);

  function openInfo(product: ProductDB) {
    setInfoProduct(product);
    setIsOpenInfo(true);
  }

  useEffect(() => {
        const cookies: any = Cookies.get('userToken');
        if (!cookies) {
          router.push('/iniciar-sesion');
        }
        if (!auth.user) {
          auth.fetchUser();
        } else if (auth.user.rol != 'Admin') router.push('/iniciar-sesion');
      }, [auth.user]);

      useEffect(() => {
        setElementos(products);
      }, [products]);

      useEffect(() => {
        const createdProductId = searchParams.get('created');
        if (!createdProductId || elementos.length === 0 || hasFocusedCreatedProduct.current) {
          return;
        }

        const createdProduct = elementos.find(
          (product) => product._id?.toString() === createdProductId
        );

        if (!createdProduct) {
          return;
        }

        hasFocusedCreatedProduct.current = true;
        setHighlightedProductId(createdProductId);
        setInfoProduct(createdProduct);
        setIsOpenInfo(true);

        requestAnimationFrame(() => {
          rowRefs.current[createdProductId]?.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          });
        });

        router.replace('/admin/productos/todos-productos', { scroll: false });
      }, [elementos, router, searchParams]);

      function openModal() {
        setIsOpen(true);
      }
    function openModalDelete(product: ProductDB) {
        setProductSelected(product);
        setIsOpenDelete(true);
      }
    
      function openEdit(product: ProductDB) {
        const id = product._id?.toString();
        if (!id || editingId) return;
        setEditingId(id);
        router.push(`/admin/productos/editar-producto/${id}`);
      }

    // Función para abrir el modal informativo
    function openInfoModal(product: ProductDB) {
      setInfoProduct(product);
      setShowInfoModal(true);
    }

      const deleteProduct = async () => {
        if(productSelected) {
    
          const productId = productSelected?._id;
    
          const res = await fetch(endpoints.product.delete(productId.toString()), {
            method: 'DELETE',
            headers: {  
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ 
               productId
            }),
            })
    
          const data = await res.json()
          await auth.fetchUser()
          const updatedProducts = products.filter(
            (product: ProductDB) => product._id !== productSelected._id
          );
          setElementos(updatedProducts);
          if (data.success) {
            toast.success(`${productSelected.name} fue eliminado correctamente`);
          }
      
          setIsOpenDelete(false);
        }
         
      };

  return (
    <AdmimDashboardLayout>
      <div className="w-full min-h-screen font-montserrat">
        <div className="flex flex-col">
          <div className="overflow-x-auto sm:-mx-6 lg:-mx-8">
            <div className="inline-block min-w-full py-2 sm:px-6 lg:px-8">
              <div className="overflow-hidden">
                <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h1 className="text-[20px] font-medium tracking-tight text-[var(--admin-fg)]">
                      Productos
                    </h1>
                    <p className="mt-1 text-[13px] text-[var(--admin-muted)]">Listado de productos</p>
                  </div>
                  <Link href="/admin/productos/crear-producto">
                    <button className="inline-flex h-8 items-center gap-1.5 rounded-[var(--admin-radius)] bg-[var(--admin-accent)] px-3 text-[13px] font-medium text-[var(--admin-accent-fg)] hover:opacity-90">
                      <PlusCircleIcon className="h-4 w-4" />
                      Crear producto
                    </button>
                  </Link>
                </div>
                <div className="overflow-hidden rounded-[var(--admin-radius)] border border-[var(--admin-border)] bg-[var(--admin-surface)]">
                <table className="min-w-full text-left">
                  <thead>
                    <tr className="border-b border-[var(--admin-border)]">
                      <th>Nombre</th>
                      <th>Id</th>
                      <th>Precio</th>
                      <th>Moneda</th>
                      <th>Tipo</th>
                      <th>Activo</th>
                      <th className="text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {elementos.map((product) => {
                      const productId = product._id?.toString();
                      const isHighlighted = highlightedProductId === productId;

                      return (
                      <tr
                        key={product._id}
                        ref={(node) => {
                          if (productId) {
                            rowRefs.current[productId] = node;
                          }
                        }}
                        className={`border-b border-[var(--admin-border)] last:border-0 ${
                          isHighlighted ? 'bg-[var(--admin-selected)]' : ''
                        }`}
                      >
                        <td className="whitespace-nowrap font-medium">
                          <button 
                            type="button"
                            onClick={() => openInfo(product)}
                            className="text-left hover:underline"
                          >
                            {product.nombre}
                          </button>
                        </td>
                        <td className="whitespace-nowrap font-mono text-[12px] text-[var(--admin-muted)]">{product._id}</td>
                        <td className="whitespace-nowrap tabular-nums">{product.precio}</td>
                        <td className="whitespace-nowrap">{product.moneda}</td>
                        <td className="whitespace-nowrap text-[var(--admin-muted)]">{product.tipo}</td>
                        <td className="whitespace-nowrap">{product.activo ? "Sí" : "No"}</td>
                        <td className="whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            {product.tipo === 'curso' ? (
                              <Link
                                href={`/admin/productos/${productId}/evaluacion`}
                                className="rounded-[var(--admin-radius)] px-2 py-1.5 text-[12px] text-[var(--admin-fg)] hover:bg-[var(--admin-hover)]"
                              >
                                Evaluación
                              </Link>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => openEdit(product)}
                              disabled={Boolean(editingId)}
                              className="rounded-[var(--admin-radius)] p-1.5 text-[var(--admin-muted)] hover:bg-[var(--admin-hover)] hover:text-[var(--admin-fg)] disabled:cursor-wait disabled:opacity-80"
                              aria-label="Editar producto"
                              aria-busy={editingId === productId}
                            >
                              {editingId === productId ? (
                                <span className="block h-4 w-4 animate-spin rounded-full border-2 border-[var(--admin-border)] border-t-[var(--admin-fg)]" />
                              ) : (
                                <PencilIcon className="h-4 w-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => openModalDelete(product)}
                              className="rounded-[var(--admin-radius)] p-1.5 text-[var(--admin-muted)] hover:bg-[var(--admin-destructive-bg)] hover:text-[var(--admin-destructive)]"
                              aria-label="Eliminar producto"
                            >
                              <TrashIcon className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
                </div>
                {/* Modal informativo del producto usando InfoModal */}
                <InfoModal
                  isOpen={isOpenInfo}
                  onClose={() => setIsOpenInfo(false)}
                  title={infoProduct?.nombre || 'Detalle del Producto'}
                  subtitle={`Tipo: ${infoProduct?.tipo || 'N/A'}`}
                  maxWidth="max-w-4xl"
                >
                  {/* Precios */}
                  {infoProduct?.tipo === 'evento' && infoProduct?.precios ? (
                    <InfoModalSection title="Precios del Evento">
                      <div className="space-y-3">
                        {infoProduct.precios.earlyBird && (
                          <InfoModalField
                            label="Early Bird"
                            value={
                              <div className="flex items-center justify-between">
                                <span className="text-lg font-medium text-[var(--admin-fg)]">${infoProduct.precios.earlyBird.price}</span>
                                <span className="text-sm text-[var(--admin-muted)]">
                                  {formatDate(infoProduct.precios.earlyBird.start)} - {formatDate(infoProduct.precios.earlyBird.end)}
                                </span>
                              </div>
                            }
                            showBorder={false}
                          />
                        )}
                        {infoProduct.precios.general && (
                          <InfoModalField
                            label="General"
                            value={
                              <div className="flex items-center justify-between">
                                <span className="text-lg font-medium text-[var(--admin-fg)]">${infoProduct.precios.general.price}</span>
                                <span className="text-sm text-[var(--admin-muted)]">
                                  {formatDate(infoProduct.precios.general.start)} - {formatDate(infoProduct.precios.general.end)}
                                </span>
                              </div>
                            }
                            showBorder={false}
                          />
                        )}
                        {infoProduct.precios.lastTickets && (
                          <InfoModalField
                            label="Últimos Tickets"
                            value={
                              <div className="flex items-center justify-between">
                                <span className="text-lg font-medium text-[var(--admin-fg)]">${infoProduct.precios.lastTickets.price}</span>
                                <span className="text-sm text-[var(--admin-muted)]">
                                  {formatDate(infoProduct.precios.lastTickets.start)} - {formatDate(infoProduct.precios.lastTickets.end)}
                                </span>
                              </div>
                            }
                            showBorder={false}
                          />
                        )}
                      </div>
                    </InfoModalSection>
                  ) : infoProduct?.tipo !== 'curso' ? (
                    <InfoModalSection title="Precio">
                      <InfoModalField
                        label="Precio"
                        value={
                          <span className="text-[18px] font-medium text-[var(--admin-fg)]">
                            ${infoProduct?.precio} {infoProduct?.moneda}
                          </span>
                        }
                        showBorder={false}
                      />
                    </InfoModalSection>
                  ) : null}

                  {/* Imagen de portada */}
                  {infoProduct?.portada && infoProduct?.tipo !== 'curso' && (
                    <InfoModalSection title="Imagen de Portada">
                      <div className="flex justify-center">
                        <div className="flex aspect-video w-full max-w-md items-center justify-center overflow-hidden rounded-lg bg-[var(--admin-hover)]">
                          <CldImage
                            src={infoProduct.portada} 
                            alt="Imagen de portada" 
                            className="object-cover w-full h-full rounded"
                            width={600}
                            height={400}
                            loading="lazy"
                            crop="fill"
                            quality={80}
                          />
                        </div>
                      </div>
                    </InfoModalSection>
                  )}

                  {/* Descripción */}
                  <InfoModalSection title="Descripción">
                    <InfoModalField
                      label=""
                      value={infoProduct?.descripcion || 'Sin descripción'}
                      showBorder={false}
                    />
                  </InfoModalSection>

                  {infoProduct?.tipo === 'curso' && (
                    <CursoProductDetails
                      cursoConfig={(infoProduct as any).cursoConfig}
                      portada={infoProduct.portada}
                      stripeProductId={(infoProduct as any).stripeProductId}
                      precio={infoProduct.precio}
                      moneda={infoProduct.moneda}
                    />
                  )}

                  {/* Links de pagos */}
                  {(() => {

                    return infoProduct?.precios && (
                      <InfoModalSection title="Links de Pagos">
                        <div className="space-y-3">
                          {infoProduct.precios.earlyBird && infoProduct.precios.earlyBird.paymentLink && (
                            <InfoModalField
                              label={`Early Bird - ${infoProduct.precios.earlyBird.price} ${infoProduct.moneda}`}
                              value={
                                <div className="flex items-center justify-between">
                                  <a 
                                    href={infoProduct.precios.earlyBird.paymentLink} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="text-[13px] text-[var(--admin-fg)] underline underline-offset-2 hover:text-[var(--admin-muted)]"
                                  >
                                    Ver link
                                  </a>
                                  <button 
                                    onClick={() => {
                                      if (infoProduct.precios?.earlyBird?.paymentLink) {
                                        navigator.clipboard.writeText(infoProduct.precios.earlyBird.paymentLink);
                                        toast.success('Link copiado al portapapeles');
                                      }
                                    }}
                                    className="text-[13px] text-[var(--admin-muted)] hover:text-[var(--admin-fg)]"
                                  >
                                    Copiar
                                  </button>
                                </div>
                              }
                              showBorder={false}
                            />
                          )}
                          {infoProduct.precios.general && infoProduct.precios.general.paymentLink && (
                            <InfoModalField
                              label={`General - ${infoProduct.precios.general.price} ${infoProduct.moneda}`}
                              value={
                                <div className="flex items-center justify-between">
                                  <a 
                                    href={infoProduct.precios.general.paymentLink} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="text-[13px] text-[var(--admin-fg)] underline underline-offset-2 hover:text-[var(--admin-muted)]"
                                  >
                                    Ver link
                                  </a>
                                  <button 
                                    onClick={() => {
                                      if (infoProduct.precios?.general?.paymentLink) {
                                        navigator.clipboard.writeText(infoProduct.precios.general.paymentLink);
                                        toast.success('Link copiado al portapapeles');
                                      }
                                    }}
                                    className="text-[13px] text-[var(--admin-muted)] hover:text-[var(--admin-fg)]"
                                  >
                                    Copiar
                                  </button>
                                </div>
                              }
                              showBorder={false}
                            />
                          )}
                          {infoProduct.precios.lastTickets && infoProduct.precios.lastTickets.paymentLink && (
                            <InfoModalField
                              label={`Últimos Tickets - ${infoProduct.precios.lastTickets.price} ${infoProduct.moneda}`}
                              value={
                                <div className="flex items-center justify-between">
                                  <a 
                                    href={infoProduct.precios.lastTickets.paymentLink} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="text-[13px] text-[var(--admin-fg)] underline underline-offset-2 hover:text-[var(--admin-muted)]"
                                  >
                                    Ver link
                                  </a>
                                  <button 
                                    onClick={() => {
                                      if (infoProduct.precios?.lastTickets?.paymentLink) {
                                        navigator.clipboard.writeText(infoProduct.precios.lastTickets.paymentLink);
                                        toast.success('Link copiado al portapapeles');
                                      }
                                    }}
                                    className="text-[13px] text-[var(--admin-muted)] hover:text-[var(--admin-fg)]"
                                  >
                                    Copiar
                                  </button>
                                </div>
                              }
                              showBorder={false}
                            />
                          )}
                        </div>
                      </InfoModalSection>
                    );
                  })()}

                  {/* Link del evento o ubicación */}
                  {infoProduct?.linkEvento && (
                    <InfoModalSection title={infoProduct.tipo === 'evento' ? 'Link del Evento' : 'Ubicación'}>
                      <InfoModalField
                        label=""
                        value={
                          <div className="flex items-center justify-between">
                            <span className="text-black truncate flex-1 mr-2">{infoProduct.linkEvento}</span>
                            <div className="flex items-center space-x-2">
                              <a 
                                href={infoProduct.linkEvento} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="whitespace-nowrap text-[13px] text-[var(--admin-fg)] underline underline-offset-2 hover:text-[var(--admin-muted)]"
                              >
                                {infoProduct.tipo === 'evento' ? 'Unirse' : 'Ver ubicación'}
                              </a>
                              <button 
                                onClick={() => {
                                  if (infoProduct.linkEvento) {
                                    navigator.clipboard.writeText(infoProduct.linkEvento);
                                    toast.success('Link copiado al portapapeles');
                                  }
                                }}
                                className="whitespace-nowrap text-[13px] text-[var(--admin-muted)] hover:text-[var(--admin-fg)]"
                              >
                                Copiar
                              </button>
                            </div>
                          </div>
                        }
                        showBorder={false}
                      />
                    </InfoModalSection>
                  )}

                  {/* PDF de presentación */}
                  {infoProduct?.pdfPresentacionUrl && (
                    <InfoModalSection title="PDF de Presentación">
                      <InfoModalField
                        label=""
                        value={
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-2 flex-1">
                              <svg className="w-5 h-5 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
                              </svg>
                              <span className="font-medium text-[var(--admin-fg)]">
                                {infoProduct.nombre || infoProduct.name}-informacion.pdf
                              </span>
                            </div>
                            <div className="flex items-center space-x-2">
                              <a 
                                href={infoProduct.pdfPresentacionUrl} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="whitespace-nowrap text-[13px] text-[var(--admin-fg)] underline underline-offset-2 hover:text-[var(--admin-muted)]"
                              >
                                Ver PDF
                              </a>
                              <button 
                                onClick={() => {
                                  if (infoProduct.pdfPresentacionUrl) {
                                    const link = document.createElement('a');
                                    link.href = infoProduct.pdfPresentacionUrl;
                                    link.download = `${infoProduct.nombre || infoProduct.name}-informacion.pdf`;
                                    link.target = '_blank';
                                    document.body.appendChild(link);
                                    link.click();
                                    document.body.removeChild(link);
                                  }
                                }}
                                className="whitespace-nowrap text-[13px] text-[var(--admin-muted)] hover:text-[var(--admin-fg)]"
                              >
                                Descargar
                              </button>
                            </div>
                          </div>
                        }
                        showBorder={false}
                      />
                    </InfoModalSection>
                  )}

                  {/* Cupón de descuento */}
                  {infoProduct?.descuento && infoProduct.descuento.codigo && (
                    <InfoModalSection title="Cupón de Descuento">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <InfoModalField
                          label="Código"
                          value={
                            <span className="rounded bg-[var(--admin-hover)] px-2 py-1 font-mono text-[var(--admin-fg)]">
                              {infoProduct.descuento.codigo}
                            </span>
                          }
                          showBorder={false}
                        />
                        <InfoModalField
                          label="Porcentaje"
                          value={`${infoProduct.descuento.porcentaje}%`}
                          showBorder={false}
                        />
                        {infoProduct.descuento.maxUsos && (
                          <InfoModalField
                            label="Máximo de usos"
                            value={infoProduct.descuento.maxUsos}
                            showBorder={false}
                          />
                        )}
                        {infoProduct.descuento.expiracion && (
                          <InfoModalField
                            label="Expira"
                            value={formatDate(infoProduct.descuento.expiracion)}
                            showBorder={false}
                          />
                        )}
                      </div>
                    </InfoModalSection>
                  )}

                  {/* Beneficios del evento */}
                  {infoProduct?.tipo === 'evento' && infoProduct?.beneficios && infoProduct.beneficios.length > 0 && (
                    <InfoModalSection title="Beneficios Incluidos">
                      <div className="space-y-2">
                        {infoProduct.beneficios.map((beneficio, index) => (
                          <div key={index} className="flex items-center space-x-3">
                            <span className="text-[var(--admin-fg)]">{beneficio}</span>
                          </div>
                        ))}
                      </div>
                    </InfoModalSection>
                  )}

                  {/* Para quién es este evento */}
                  {infoProduct?.tipo === 'evento' && infoProduct?.paraQuien && infoProduct.paraQuien.length > 0 && (
                    <InfoModalSection title="¿Para quién es este evento?">
                      <div className="space-y-2">
                        {infoProduct.paraQuien.map((item, idx) => (
                          <div key={idx} className="flex items-center space-x-3">
                            <span className="text-[var(--admin-fg)]">{item}</span>
                          </div>
                        ))}
                      </div>
                    </InfoModalSection>
                  )}

                  {/* Aprendizajes del evento */}
                  {infoProduct?.tipo === 'evento' && infoProduct?.aprendizajes && infoProduct.aprendizajes.length > 0 && (
                    <InfoModalSection title="¿Qué vas a aprender?">
                      <div className="space-y-2">
                        {infoProduct.aprendizajes.map((item, idx) => (
                          <div key={idx} className="flex items-center space-x-3">
                            <span className="text-[var(--admin-fg)]">{item}</span>
                          </div>
                        ))}
                      </div>
                    </InfoModalSection>
                  )}

                  {/* Galería de imágenes */}
                  {infoProduct?.imagenes && infoProduct.imagenes.length > 0 && (
                    <InfoModalSection title="Galería de Imágenes">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        {infoProduct.imagenes.map((img, idx) => (
                          <div key={idx} className="flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-[var(--admin-hover)]">
                            <CldImage
                              src={img} 
                              alt={`Imagen ${idx + 1}`} 
                              className="object-cover w-full h-full rounded"
                              width={400}
                              height={400}
                              loading="lazy"
                              crop="fill"
                              quality={80}
                            />
                          </div>
                        ))}
                      </div>
                    </InfoModalSection>
                  )}

                  {/* Etiquetas */}
                  {infoProduct?.etiquetas && infoProduct.etiquetas.length > 0 && (
                    <InfoModalSection title="Etiquetas">
                      <div className="flex flex-wrap gap-2">
                        {infoProduct.etiquetas.map((tag, idx) => (
                          <span
                            key={idx}
                            className="rounded-full bg-[var(--admin-hover)] px-2 py-1 text-sm text-[var(--admin-fg)]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </InfoModalSection>
                  )}

                  {/* ID del Producto */}
                  <InfoModalSection title="Información Técnica">
                    <InfoModalField
                      label="ID del Producto"
                      value={infoProduct?._id || 'N/A'}
                      showBorder={false}
                    />
                  </InfoModalSection>
                </InfoModal>
                <DeleteProduct
                  product={productSelected}
                  deleteProduct={deleteProduct}
                  isOpen={isOpenDelete}
                  setIsOpen={setIsOpenDelete}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </AdmimDashboardLayout>
  );
};

export default AllProducts;
