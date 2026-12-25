function renderInline(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
      <strong key={i} className="font-extrabold text-white">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    ),
  );
}

export default function ChatText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((raw, i) => {
        const line = raw.trimEnd();
        if (!line.trim()) return <div key={i} className="h-1" />;
        const heading = line.match(/^#{1,4}\s+(.*)/);
        if (heading) {
          return (
            <p key={i} className="pt-2 font-extrabold text-emerald-300">
              {renderInline(heading[1])}
            </p>
          );
        }
        const bullet = line.match(/^(\s*)[-*•]\s+(.*)/);
        if (bullet) {
          const nested = bullet[1].length >= 2;
          return (
            <div key={i} className={`flex gap-2 ${nested ? 'ps-5' : ''}`}>
              <span className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${nested ? 'bg-stone-600' : 'bg-emerald-400'}`} />
              <span>{renderInline(bullet[2])}</span>
            </div>
          );
        }
        return <p key={i}>{renderInline(line)}</p>;
      })}
    </div>
  );
}
