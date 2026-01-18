FROM node:18-alpine

# Install system dependencies for building native modules
RUN apk add --no-cache git python3 make g++

WORKDIR /app

# Copy package files first to leverage Docker cache
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy the rest of the project
COPY . .

# Compile contracts to ensure everything is ready
RUN npx hardhat compile

# Default command runs the test suite
CMD ["npx", "hardhat", "test"]