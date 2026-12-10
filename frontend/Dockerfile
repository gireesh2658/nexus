FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .

ARG VITE_SIGNAL_URL=""
ARG VITE_ANALYSIS_URL=""
ARG VITE_LIVEKIT_WS_URL=""
ENV VITE_SIGNAL_URL=${VITE_SIGNAL_URL}
ENV VITE_ANALYSIS_URL=${VITE_ANALYSIS_URL}
ENV VITE_LIVEKIT_WS_URL=${VITE_LIVEKIT_WS_URL}

RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
