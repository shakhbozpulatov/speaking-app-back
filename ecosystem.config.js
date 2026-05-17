module.exports = {
    apps: [
        {
            name: 'shakhbozpulatov',
            script: 'dist/main.js',
            cwd: '/var/www/ai-chat-backend/speaking-app-back',
            instances: 1,
            exec_mode: 'fork',
            autorestart: true,
            watch: false,
            max_memory_restart: '500M',
            env: {
                NODE_ENV: 'production',
                PORT: 3001,
            },
            error_file: '/var/log/pm2/shakhbozpulatov-error.log',
            out_file: '/var/log/pm2/shakhbozpulatov-out.log',
            time: true,
        },
    ],
};