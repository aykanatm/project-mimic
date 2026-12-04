# Stage 1: Build
FROM node:20.11.0-alpine as build

WORKDIR /usr/src/app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Stage 2: Production (Nginx)
FROM nginx:1.25.3-alpine

# Copy built files from the build stage to Nginx's default public folder
COPY --from=build /usr/src/app/dist /usr/share/nginx/html

# Copy custom Nginx configuration to support SPA deep linking (try_files)
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
