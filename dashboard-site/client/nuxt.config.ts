import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  css: ['~/assets/css/main.css'],
  vite: {
    optimizeDeps: {
      include: [
        'chart.js',
        'gsap',
        'vue-chartjs',
      ],
    },
    plugins: [
      tailwindcss(),
    ],
  },
})
