import CursoHome from '../../../../components/PageComponent/Course/CursoHome';
import EscuelaInicio from '../../../../components/PageComponent/Escuela/EscuelaInicio';

export default function Page({ params }: { params: { cursoNombre: string } }) {
  const slug = (params.cursoNombre || '').trim().toLowerCase();
  if (slug === 'escuela' || slug === 'escuela-online') {
    return <EscuelaInicio />;
  }
  return <CursoHome slug={params.cursoNombre} />;
}
