// What node's test runner itself reports, for ci.mjs: one line of JSON for each thing that is not a plain test that ran, and the
// totals last. The printed summary alone is not enough: it counts a switched-off group as nothing.
export default async function* events(source) {
  const kids = new Map(), say = (off) => JSON.stringify(off) + '\n';
  for await (const { type, data } of source) {
    if (type === 'test:pass' || type === 'test:fail') {
      const suite = data.details?.type === 'suite', n = data.nesting, seen = kids.get(data.file) ?? []; kids.set(data.file, seen);
      if (data.skip !== undefined) yield say({ off: 'skipped', name: data.name }); else if (suite && !seen[n + 1]) yield say({ off: 'empty group', name: data.name });
      if (data.todo !== undefined) yield say({ off: 'todo', name: data.name });
      if (!suite && n === 0 && /\.test\.js$/.test(data.name) && data.file?.endsWith(data.name)) yield say({ off: 'file without tests', name: data.name });
      seen[n + 1] = 0; seen[n] = (seen[n] ?? 0) + 1;
    } else if (type === 'test:diagnostic' && /\bonly\b.*--test-only/.test(data.message)) yield say({ off: 'only', name: data.file ?? '' });
    else if (type === 'test:summary' && !data.file) yield say({ counts: data.counts });
  }
}
