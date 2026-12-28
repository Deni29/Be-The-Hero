import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiPower, FiTrash2 } from 'react-icons/fi';

import api from '../../services/api';
import { authenticatedOptions, clearSession, readSession } from '../../services/session';

import './styles.css';

import logoImg from '../../assets/logo.svg';

export default function Profile() {
    const [incidents, setIncidents] = useState([]);
    const navigate = useNavigate();

    const ongName = readSession()?.name;

    useEffect(() => {
        api.get('profile', authenticatedOptions()).then(response => {
            setIncidents(response.data);
        }).catch(err => {
            if (err.response?.status === 401) {
                clearSession();
                navigate('/', { replace: true });
            } else alert('Erro ao carregar casos.');
        });
    }, [navigate]);

    async function handleDeleteIncident(id) {
        try {
            await api.delete(`incidents/${id}`, authenticatedOptions());
            setIncidents(current => current.filter(incident => incident.id !== id));
        } catch (err) {
            if (err.response?.status === 401) {
                clearSession();
                navigate('/', { replace: true });
            } else alert('Erro ao deletar caso, tente novamente.');
        }
    }

    async function handleLogout() {
        try {
            await api.delete('sessions', authenticatedOptions());
        } catch (err) {
            if (err.response?.status !== 401) {
                alert('Não foi possível revogar a sessão. Tente sair novamente.');
                return;
            }
        }
        clearSession();
        navigate('/', { replace: true });
    }

    return (
        <div className="profile-container">
            <header>
                <img src={logoImg} alt="Be The Hero"/>
                <span>Bem vindo, {ongName}</span>

                <Link className="button" to="/incidents/new">Cadastrar novo caso</Link>
                <button onClick={handleLogout} type="button" aria-label="Sair">
                    <FiPower size={18} color="#e02041" />
                </button>
            </header>

            <h1>Casos cadastrados</h1>
            <ul>
                {incidents.map(incident => (
                    <li key={incident.id}>
                        <strong>CASO:</strong>
                        <p>{incident.title}</p>

                        <strong>DESCRIÇÃO:</strong>
                        <p>{incident.description}</p>

                        <strong>VALOR:</strong>
                        <p>{Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL'}).format(incident.value)}</p>

                        <button onClick={() => handleDeleteIncident(incident.id)} type="button" aria-label={`Excluir caso ${incident.title}`}>
                            <FiTrash2 size={20} color="#a8a8b3" />
                        </button>
                    </li> 
                ))}
            </ul>
        </div>
    );
}