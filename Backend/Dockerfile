FROM node:22-alpine AS base
WORKDIR /app
COPY package*.json ./
EXPOSE 8000
CMD ["npm", "start"]

FROM base AS development
RUN npm ci
COPY --chown=node:node . .
USER node

FROM base AS production
RUN npm ci --omit=dev
COPY --chown=node:node . .
USER node
