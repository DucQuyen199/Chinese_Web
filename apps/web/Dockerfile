FROM node:22-alpine AS build
WORKDIR /app
ARG VITE_API_URL=http://localhost:5000/api/v1
ENV VITE_API_URL=$VITE_API_URL
COPY package.json ./
RUN npm install
COPY tsconfig.json tsconfig.app.json tsconfig.node.json vite.config.ts darkTheme.ts eslint.config.js index.html ./
COPY materials.mjs ./
COPY src ./src
COPY public ./public
# Build the published HSK 1-4 catalog from the working catalog inside the image.
COPY release-course.mjs ./
RUN node release-course.mjs && npm test && npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=10s --timeout=3s --retries=5 CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
