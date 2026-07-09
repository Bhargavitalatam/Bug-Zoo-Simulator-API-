# --- Build Stage ---
FROM node:26-slim AS builder

WORKDIR /usr/src/app

# Copy dependency manifests
COPY package*.json ./

# Install dependencies (development & production)
RUN npm ci

# Copy the rest of the application files
COPY . .

# Run test suite to validate correctness during build
RUN npm run test

# Prune devDependencies to keep production image light
RUN npm prune --production

# --- Production Stage ---
FROM node:26-slim

WORKDIR /usr/src/app

# Copy production artifacts from builder
COPY --from=builder /usr/src/app/package*.json ./
COPY --from=builder /usr/src/app/node_modules ./node_modules
COPY --from=builder /usr/src/app/src ./src
COPY --from=builder /usr/src/app/.env.example ./.env.example

# Set default production environment configurations
ENV PORT=8080
ENV NODE_ENV=production
ENV LOG_LEVEL=info
ENV DB_PATH=/usr/src/app/zoo.db
ENV SIMULATION_INTERVAL_MS=2000

# Expose REST API port
EXPOSE 8080

# Command to execute the application
CMD ["node", "src/main.js"]
