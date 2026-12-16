import { Suspense } from 'react';
import { TvApp } from './TvApp';

export default function Page(props: PageProps<'/tv/[code]'>) {
  return (
    <Suspense fallback={null}>
      <WithCode params={props.params} />
    </Suspense>
  );
}

async function WithCode({ params }: { params: PageProps<'/tv/[code]'>['params'] }) {
  const { code } = await params;
  return <TvApp code={code.toUpperCase()} />;
}
