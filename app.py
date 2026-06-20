import os
import sqlite3
import string
import secrets
from urllib.parse import urlparse
from flask import Flask, render_template, request, jsonify, redirect

# Initialize the Flask application
app = Flask(__name__)

# Define the SQLite database file name
DB_FILE = 'urls.db'

def init_db():
    """
    Initializes the database and creates the 'urls' table if it does not already exist.
    """
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS urls (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            original_url TEXT NOT NULL,
            short_code TEXT NOT NULL UNIQUE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    conn.commit()
    conn.close()

def generate_short_code(length=6):
    """
    Generates a unique random alphanumeric short code of specified length.
    Ensures that the generated code is not already present in the database.
    """
    # Alphanumeric characters: letters (a-z, A-Z) and digits (0-9)
    characters = string.ascii_letters + string.digits
    while True:
        # Securely pick random characters to form the code
        code = ''.join(secrets.choice(characters) for _ in range(length))
        
        # Check if the code is already used in the database
        conn = sqlite3.connect(DB_FILE)
        cursor = conn.cursor()
        cursor.execute("SELECT 1 FROM urls WHERE short_code = ?", (code,))
        exists = cursor.fetchone()
        conn.close()
        
        # If code is unique, return it; otherwise, loop and generate a new one
        if not exists:
            return code

def is_valid_url(url):
    """
    Validates the format of a URL.
    Returns True if the URL starts with http:// or https:// and has a domain.
    """
    try:
        result = urlparse(url)
        # Scheme must be http or https and netloc (domain) must be present
        return all([result.scheme in ['http', 'https'], result.netloc])
    except Exception:
        return False

# Initialize the SQLite database table when the application starts
init_db()

@app.route('/')
def index():
    """
    Route to serve the main application page.
    Renders the HTML file index.html.
    """
    return render_template('index.html')

@app.route('/api/shorten', methods=['POST'])
def shorten_url():
    """
    API endpoint that accepts a long URL in a JSON payload, 
    generates a short code, stores it, and returns the shortened URL.
    """
    # Parse the incoming JSON data
    data = request.get_json()
    if not data or 'url' not in data:
        return jsonify({'error': 'URL is required'}), 400
        
    original_url = data['url'].strip()
    
    # Validate the structure of the incoming URL
    if not is_valid_url(original_url):
        return jsonify({'error': 'Invalid URL. Make sure it starts with http:// or https://'}), 400

    try:
        conn = sqlite3.connect(DB_FILE)
        cursor = conn.cursor()
        
        # Check if the URL has already been shortened to prevent duplicate records
        cursor.execute("SELECT short_code FROM urls WHERE original_url = ?", (original_url,))
        row = cursor.fetchone()
        
        if row:
            # Use the existing short code if the URL was shortened before
            short_code = row[0]
        else:
            # Generate a new unique short code
            short_code = generate_short_code()
            # Store the mapping in the SQLite database
            cursor.execute(
                "INSERT INTO urls (original_url, short_code) VALUES (?, ?)",
                (original_url, short_code)
            )
            conn.commit()
            
        conn.close()
        
        # Build the complete shortened URL using the request host (e.g., http://127.0.0.1:5000/)
        short_url = f"{request.host_url}{short_code}"
        
        # Return success response with 201 Created status
        return jsonify({
            'original_url': original_url,
            'short_code': short_code,
            'short_url': short_url
        }), 201
        
    except sqlite3.Error as e:
        # Return a 500 error if something goes wrong with the database
        return jsonify({'error': f'Database error: {str(e)}'}), 500

@app.route('/api/history', methods=['GET'])
def get_history():
    """
    API endpoint that returns the total count of shortened links 
    and details of the 5 most recently created records.
    """
    try:
        conn = sqlite3.connect(DB_FILE)
        cursor = conn.cursor()
        
        # Get total count of shortened URLs
        cursor.execute("SELECT COUNT(*) FROM urls")
        total_count = cursor.fetchone()[0]
        
        # Retrieve the 5 most recently created URLs
        cursor.execute("SELECT original_url, short_code, created_at FROM urls ORDER BY id DESC LIMIT 5")
        rows = cursor.fetchall()
        conn.close()
        
        history = []
        for row in rows:
            history.append({
                'original_url': row[0],
                'short_code': row[1],
                'short_url': f"{request.host_url}{row[1]}",
                'created_at': row[2]
            })
            
        return jsonify({
            'total_shortened': total_count,
            'history': history
        }), 200
        
    except sqlite3.Error as e:
        return jsonify({'error': f'Database error: {str(e)}'}), 500

@app.route('/<short_code>')
def redirect_to_url(short_code):
    """
    Route that handles short URLs (e.g. http://localhost:5000/aB3d2).
    Looks up the code in the database and redirects the user to the original URL.
    """
    try:
        conn = sqlite3.connect(DB_FILE)
        cursor = conn.cursor()
        # Retrieve the original URL associated with the short code
        cursor.execute("SELECT original_url FROM urls WHERE short_code = ?", (short_code,))
        row = cursor.fetchone()
        conn.close()
        
        if row:
            original_url = row[0]
            # Perform a temporary HTTP 302 redirect to the original long URL
            return redirect(original_url)
        else:
            # If the short code does not exist, show the homepage with an error alert
            return render_template('index.html', error_msg="Oops! The short URL code was not found."), 404
            
    except sqlite3.Error:
        # Show database error on the homepage with an error alert
        return render_template('index.html', error_msg="A database error occurred. Please try again later."), 500

if __name__ == '__main__':
    # Start the Flask web application in debug mode on port 5000
    app.run(debug=True, port=5000)