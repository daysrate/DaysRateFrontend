# Website image. Not built into a container on the machine this was written on (no Docker there);
# the same `next build` it runs was run natively and the standalone server was started and exercised.
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# API_BASE_URL is read at BUILD time (it becomes the /backend rewrite), so it must be the
# address the website's server uses to reach the backend, over HTTPS.
ARG API_BASE_URL
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_CONTACT_EMAIL
ENV API_BASE_URL=$API_BASE_URL NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL NEXT_PUBLIC_CONTACT_EMAIL=$NEXT_PUBLIC_CONTACT_EMAIL
RUN test -n "$API_BASE_URL" || (echo "build with --build-arg API_BASE_URL=https://..." && exit 1)
RUN npm run build

FROM node:22-slim
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
