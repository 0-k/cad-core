import { NeutralHeader } from "./NeutralHeader";
import { useExtensions } from "./useExtensions";

export function HeaderSlot() {
  const extensions = useExtensions();
  const headers = extensions.filter((ext) => ext.Header);
  if (headers.length === 0) return <NeutralHeader />;
  return (
    <>
      {headers.map((ext) =>
        ext.Header ? <ext.Header key={ext.id} /> : null,
      )}
    </>
  );
}
