import { readFileSync, readdirSync } from 'node:fs'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  worker: { format: 'es' },
  build: {
    rolldownOptions: {
      input: [
        'index.html',
        ...readdirSync('.', { withFileTypes: true })
          .filter((entry) => entry.isDirectory() && /^\d{2}$/.test(entry.name))
          .map((entry) => entry.name + '/index.html'),
      ],
      output: {
        codeSplitting: {
          groups: [
            { name: 'three-core', test: /three\.core\.js$/ },
            { name: 'three-webgl', test: /three\.module\.js$/ },
          ],
        },
      },
    },
  },
  plugins: [
    {
      name: 'third-party-notices',
      apply: 'build',
      generateBundle() {
        const files = [
          '@mediapipe/tasks-vision/LICENSE',
          '@mediapipe/tasks-vision/NOTICE',
          '@fontsource/nunito/LICENSE',
          'three/LICENSE',
          'three/examples/jsm/libs/draco/README.md',
        ]
        const source = files
          .map((file) => file + '\n\n' + readFileSync('node_modules/' + file, 'utf8'))
          .join('\n\n') + '\n\nmeshoptimizer\n\n' + readFileSync('art/meshoptimizer-LICENSE.txt', 'utf8')
        this.emitFile({ type: 'asset', fileName: 'third-party-notices.txt', source })
      },
    },
  ],
})
