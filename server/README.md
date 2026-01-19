# Backend for Dissacord server

# Installation
```sh
# Install dependencies
sudo apt install php php-curl

# Install composer
curl -sS https://getcomposer.org/installer | php
sudo mv composer.phar /usr/local/bin/composer
sudo chmod +x /usr/local/bin/composer
composer -V # Verify installation

# Install server requirements (do not install debug or I kill you)
composer install --no-dev --optimize-autoloader --no-scripts --classmap-authoritative --prefer-dist
```

# Test API
Start local server
```sh
php -S localhost:8000 -t .
```

# ENV file
Example of a .env file
```
DB_HOST="localhost"
DB_USER="root"
DB_PASS=""
DB_DATABASE="my_db"
DB_PORT="3306"
JWT_SECRET="secretkey"
```
