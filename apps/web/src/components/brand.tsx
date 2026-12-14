import { Link } from 'react-router-dom';

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/home" className="brand" aria-label="HanLearn trang chủ">
      <img className="brand-mark brand-logo" src="/favicon.svg" alt="" width={34} height={34} />
      {!compact && (
        <span>
          Han<span>Learn</span>
        </span>
      )}
    </Link>
  );
}
