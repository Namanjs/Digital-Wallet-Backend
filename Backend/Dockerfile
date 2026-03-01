FROM node:18-alpine

WORKDIR /app

# 1. Copy package files first (for Layer Caching)
COPY package*.json ./

# 2. Install dependencies
RUN npm ci --omit=dev

# 3. Copy the rest of the code AND set ownership to 'node' user
COPY --chown=node:node . .

# 4. Switch to the non-root user (Security Best Practice)
USER node

# 5. Expose the CORRECT port (Matches your .env), its just note for self, the port actually open in docker-compose file
EXPOSE 8000

#Only one per docker file, order matters here, its like saying npm start(start npm will throw error cause it will try to find command start and give it the word npm)
CMD ["npm", "start"] 