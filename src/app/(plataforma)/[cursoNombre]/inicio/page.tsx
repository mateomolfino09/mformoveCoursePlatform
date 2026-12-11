import CursoHome from '../../../../components/PageComponent/Course/CursoHome';

export default function Page({ params }: { params: { cursoNombre: string } }) {
  return <CursoHome slug={params.cursoNombre} />;
}
