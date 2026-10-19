/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: { extend: { colors: { ink: '#0b0d10', sidebar: '#0f1115', surface: '#14171c', raised: '#191d23', line: '#292e36', text: '#e6e9ef', secondary: '#9299a5', muted: '#69717d', accent: '#8b9cff', success: '#4ccb91', warning: '#e9b766', danger: '#f07178' }, fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui'] } } },
  plugins: [],
};


