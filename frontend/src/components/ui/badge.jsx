export function Badge({ children }) {
  return (
    <span className="px-2 py-1 rounded-full bg-blue-100 text-blue-700 text-sm">
      {children}
    </span>
  );
}