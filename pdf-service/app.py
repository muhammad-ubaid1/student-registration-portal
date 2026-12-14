from flask import Flask, request, send_file, jsonify
from io import BytesIO
from generate_pdf import build_pdf

app = Flask(__name__)

@app.get('/health')
def health():
    return jsonify({'status': 'ok'})

@app.post('/generate')
def generate():
    payload = request.get_json(force=True)
    try:
        pdf = build_pdf(payload['type'], payload.get('data', {}))
        return send_file(BytesIO(pdf), mimetype='application/pdf', as_attachment=False)
    except Exception as exc:
        app.logger.exception('PDF generation failed')
        return jsonify({'message': str(exc)}), 400

if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5001, debug=True)
