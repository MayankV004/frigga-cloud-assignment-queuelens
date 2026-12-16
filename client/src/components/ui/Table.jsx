import { useId } from 'react';

export function Table({ stickyHeader = true, caption, className = '', children }) {
  const captionId = useId();

  return (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby={captionId}
      className={`overflow-x-auto bg-[var(--surface)] ${className}`}
    >
      <table className="w-full border-collapse text-left text-sm">
        <caption id={captionId} className="visually-hidden">
          {caption}
        </caption>
        <thead
          className={`border-b border-[var(--border)] text-xs font-medium text-[var(--text-subtle)] ${
            stickyHeader ? 'sticky top-0 z-10 bg-[var(--surface)]' : ''
          }`}
        >
          {children?.[0]}
        </thead>
        <tbody className="divide-y divide-[var(--border)]">
          {children?.slice(1)}
        </tbody>
      </table>
    </div>
  );
}

export function TableContainer({
  caption,
  className = '',
  children,
}) {
  const captionId = useId();

  return (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby={captionId}
      className={`overflow-x-auto bg-[var(--surface)] ${className}`}
    >
      <table className="w-full border-collapse text-left text-sm">
        <caption id={captionId} className="visually-hidden">
          {caption}
        </caption>
        {children}
      </table>
    </div>
  );
}

export function TableHeader({ sticky = true, className = '', children }) {
  return (
    <thead
      className={`border-b border-[var(--border)] text-xs font-medium text-[var(--text-subtle)] ${
        sticky ? 'sticky top-0 z-10 bg-[var(--surface)]' : ''
      } ${className}`}
    >
      {children}
    </thead>
  );
}

export function TableHeaderCell({ className = '', children, ...props }) {
  return (
    <th
      scope="col"
      className={`h-9 px-3 py-2 first:pl-0 last:pr-0 font-medium whitespace-nowrap ${className}`}
      {...props}
    >
      {children}
    </th>
  );
}

export function TableRow({ className = '', children, ...props }) {
  return (
    <tr
      className={`h-11 transition-colors duration-[var(--dur-fast)] hover:bg-[var(--bg)] ${className}`}
      {...props}
    >
      {children}
    </tr>
  );
}

export function TableCell({ className = '', children, ...props }) {
  return (
    <td
      className={`px-3 py-2.5 first:pl-0 last:pr-0 align-middle ${className}`}
      {...props}
    >
      {children}
    </td>
  );
}
