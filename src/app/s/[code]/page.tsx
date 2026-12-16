import { PhoneApp } from './PhoneApp';

export default async function Page(props: PageProps<'/s/[code]'>) {
  const { code } = await props.params;
  return <PhoneApp code={code.toUpperCase()} />;
}
