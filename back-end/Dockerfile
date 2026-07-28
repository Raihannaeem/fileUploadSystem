# Use lightweight Node.js base image
FROM node:20-slim

# Set working directory
WORKDIR /app

# Copy dependency definition files
COPY package*.json ./

# Install production dependencies
RUN npm ci --omit=dev

# Copy application source files
COPY . .

# Expose backend port
EXPOSE 3333

# Start the application
CMD ["node", "server.js"]
