module.exports = {
    apps: [
        {
            name: 'shakhbozpulatov',
            script: 'dist/main.js',
            cwd: '/var/www/your-nest-app',
            instances: 1,              // CPU yadrosi ko'p bo'lsa 'max' qiling
            exec_mode: 'fork',         // cluster mode uchun 'cluster'
            autorestart: true,
            watch: false,
            max_memory_restart: '500M',
            env: {
                NODE_ENV: 'production',
                PORT: 3000,
            },
            error_file: '/var/log/pm2/shakhbozpulatov-error.log',
            out_file: '/var/log/pm2/shakhbozpulatov-out.log',
            time: true,
        },
    ],
};