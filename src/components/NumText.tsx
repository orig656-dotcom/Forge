/** Renders text with every number wrapped in the LTR tabular `.num` style. */
export default function NumText({ text }: { text: string }) {
  const parts = text.split(/([+-]?\d+(?:[.,]\d+)?(?:%|×)?)/g);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 ? (
          <span key={i} className="num">
            {p}
          </span>
        ) : (
          p
        ),
      )}
    </>
  );
}
