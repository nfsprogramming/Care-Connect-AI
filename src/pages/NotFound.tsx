import { Link } from 'react-router-dom';
import { PageHeader } from '../components/ui';

export function NotFound() {
  return (
    <PageHeader
      title="Page not found"
      subtitle="That address doesn't exist in CareConnect."
      action={<Link to="/" className="btn bg-white text-violet-800">Back to home</Link>}
    />
  );
}
