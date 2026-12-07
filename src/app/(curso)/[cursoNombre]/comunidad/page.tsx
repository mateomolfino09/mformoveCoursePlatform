import CursoComunidad from '../../../../components/PageComponent/Course/CursoComunidad';

export default function Page({ params }: { params: { cursoNombre: string } }) {
  return <CursoComunidad slug={params.cursoNombre} />;
}
