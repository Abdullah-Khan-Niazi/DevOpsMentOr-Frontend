/** Email with a break opportunity after `@`, so narrow columns wrap at a word boundary, not mid-word. */
export function BreakableEmail({ email }: { email: string }) {
  const [local, domain] = email.split('@');
  if (domain === undefined) return <>{email}</>;
  return (
    <>
      {local}@<wbr />
      {domain}
    </>
  );
}
