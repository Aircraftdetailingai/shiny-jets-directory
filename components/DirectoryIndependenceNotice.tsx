import { DIRECTORY_INDEPENDENCE_NOTICE } from '@/lib/directory-notice';

export default function DirectoryIndependenceNotice({ className }: { className?: string }) {
  return <p className={className}>{DIRECTORY_INDEPENDENCE_NOTICE}</p>;
}
