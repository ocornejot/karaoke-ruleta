import { notFound } from 'next/navigation';
import { DemoReactions } from './DemoReactions';

// DEMO TEMPORAL para revisar cómo se ven las reacciones. Solo existe en desarrollo; se borra cuando Octavio lo apruebe.
export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <DemoReactions />;
}
