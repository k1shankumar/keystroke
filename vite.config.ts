import { defineConfig } from 'vite'

// Cache Three's math and geometry separately from the renderer and our model.
export default defineConfig({
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: 'three-core', test: /three\/build\/three\.core\.js/ }],
        },
      },
    },
  },
})
