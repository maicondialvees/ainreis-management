// Configuração central da API — em produção, troque pela URL do seu backend
window.AINREIS_CONFIG = {
  API_BASE: (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'http://localhost:8000/api/v1'
    : `${window.location.origin}/api/v1`,
};