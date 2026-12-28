const connection = require('../database/connection');

module.exports = {
    async index(request, response) { // método para listar os casos(incidents) cadastrados com limite de até 5
        const page = request.query.page === undefined ? 1 : Number(request.query.page);
        if ((request.query.page !== undefined && typeof request.query.page !== 'string') ||
            !Number.isSafeInteger(page) || page < 1 || page > 100000) {
            return response.status(400).json({ error: 'Invalid page.' });
        }
        
        const [count] = await connection('incidents').count();

        const incidents = await connection('incidents')
            .join('ongs', 'ongs.id', '=', 'incidents.ong_id')
            .orderBy('incidents.id', 'asc')
            .limit(5)
            .offset((page - 1) * 5)
            .select([
                'incidents.*',  
                'ongs.name', 
                'ongs.email', 
                'ongs.whatsapp', 
                'ongs.city', 
                'ongs.uf'
            ]);

        response.header('X-Total-Count', count['count(*)']);

        return response.json(incidents);
    },

    async create(request, response) { // criar novo caso(incident)
        const { title, description, value } = request.body || {};
        const amount = typeof value === 'string' && /^\d+(\.\d{1,2})?$/.test(value) ? Number(value) : value;
        if (typeof title !== 'string' || !title.trim() || title.length > 150 ||
            typeof description !== 'string' || !description.trim() || description.length > 2000 ||
            typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || amount > 1000000000) {
            return response.status(400).json({ error: 'Invalid incident data.' });
        }
        
        const ong_id = request.auth.ongId;


        const [id] = await connection('incidents').insert({
            title,
            description,
            value: amount,
            ong_id,
        });

        return response.json({ id });
    },

    async delete(request, response) { // excluir um caso(incident)
        const { id } = request.params;
        if (!/^\d+$/.test(id) || !Number.isSafeInteger(Number(id)) || Number(id) < 1) {
            return response.status(400).json({ error: 'Invalid incident ID.' });
        }
        const ong_id = request.auth.ongId;

        const incident = await connection('incidents')
            .where('id', id)
            .select('ong_id')
            .first();
        
        if (!incident) {
            return response.status(404).json({ error: 'Incident not found.' });
        }
        if (!ong_id || incident.ong_id !== ong_id) {
            return response.status(403).json({ error: 'Operation not permitted.' });
        }

        const deleted = await connection('incidents').where({ id, ong_id }).delete();
        if (!deleted) return response.status(404).json({ error: 'Incident not found.' });

        return response.status(204).send();
    }
};