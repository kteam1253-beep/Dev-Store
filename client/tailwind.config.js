export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        discord: {
          bg: "#0f1117",
          panel: "#1e1f29",
          soft: "#2b2d3a",
          line: "#353849",
          blurple: "#5865f2",
          green: "#57f287",
          red: "#ed4245",
          yellow: "#fee75c"
        }
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(255,255,255,.06), 0 18px 50px rgba(0,0,0,.35)"
      }
    }
  },
  plugins: []
};
