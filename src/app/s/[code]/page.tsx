import { Suspense } from 'react';
import { PhoneApp } from './PhoneApp';

export default function Page(props: PageProps<'/s/[code]'>) {
  return (
    <Suspense fallback={null}>
      <WithCode params={props.params} />
    </Suspense>
  );
}

async function WithCode({ params }: { params: PageProps<'/s/[code]'>['params'] }) {
  const { code } = await params;
  return <PhoneApp code={code.toUpperCase()} />;
}
