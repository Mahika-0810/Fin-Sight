import { Hammer } from 'lucide-react';
import Card from '../components/Card.jsx';
import EmptyState from '../components/EmptyState.jsx';
import PageHeader from '../components/PageHeader.jsx';

/**
 * Honest placeholder for pages whose backend does not exist yet.
 * It has no fake controls: it says what will be built and in which phase.
 */
export default function ComingSoonPage({ title, description, phase, features }) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <Card>
        <EmptyState icon={Hammer} title={`Planned for Phase ${phase}`}>
          This page needs backend support that has not been built yet.
        </EmptyState>
        {features?.length > 0 && (
          <ul className="mx-auto mb-4 max-w-sm list-disc space-y-1 pl-5 text-sm text-slate-400">
            {features.map((f) => <li key={f}>{f}</li>)}
          </ul>
        )}
      </Card>
    </>
  );
}
