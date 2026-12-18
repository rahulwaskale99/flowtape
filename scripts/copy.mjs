import { readFile, writeFile, cp, mkdir } from 'node:fs/promises'
const html = await readFile('dist/index.html', 'utf8')
const js = await readFile('dist/' + html.match(/src="(.+?\.js)"/)[1], 'utf8')
const css = await readFile('dist/' + html.match(/href="(\.\/assets\/.+?\.css)"/)[1], 'utf8')

const bundle = html
  .replace(
    /<script type="module".+?<\/script>/,
    () => '<script type="module">' + js.replace(/<\/script/gi, '<\\/script') + '</script>',
  )
  .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + css + '</style>')
await writeFile('dist/flowtape.html', bundle)
await cp('media', 'dist/media', { recursive: true })
await mkdir('dist/licenses', { recursive: true })
for (const name of [
  'react',
  'lucide-react',
  '@fontsource-variable/inter',
  '@fontsource-variable/jetbrains-mono',
])
  await cp('node_modules/' + name + '/LICENSE', 'dist/licenses/' + name.split('/').pop() + '.txt')
