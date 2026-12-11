pipeline {
    agent any
    options {
        skipDefaultCheckout(true)
        disableConcurrentBuilds()
        disableRestartFromStage()
        skipStagesAfterUnstable()
        buildDiscarder(logRotator(numToKeepStr: '10'))
        timeout(time: 20, unit: 'MINUTES')
    }
    stages {
        stage('Checkout') {
            steps { deleteDir(); checkout scm }
        }
        stage('Install') {
            steps { sh 'node --version && npm --version && npm ci --no-audit --no-fund' }
        }
        stage('Test') {
            steps { sh 'npm run test:ci' }
            post { always { script { if (fileExists('reports/junit.xml')) { junit testResults: 'reports/junit.xml' } } } }
        }
        stage('Build') {
            steps { sh 'npm run build' }
        }
        stage('Package') {
            when { branch 'main' }
            steps {
                sh 'tar -czf cloudmart.tar.gz -C dist . && sha256sum cloudmart.tar.gz > cloudmart.tar.gz.sha256'
                archiveArtifacts artifacts: 'cloudmart.tar.gz,cloudmart.tar.gz.sha256,dist/build-info.json,reports/junit.xml', fingerprint: true
            }
        }
        stage('Deploy') {
            when { allOf { branch 'main'; expression { env.CLOUDMART_DEPLOY_ENABLED == 'true' } } }
            steps {
                sshagent(credentials: ['ec2-fastapi-deploy-key']) {
                    sh '''#!/bin/bash
set -euo pipefail
: "${FASTAPI_DEPLOY_HOST:?Missing host}"
TARGET="deploy@${FASTAPI_DEPLOY_HOST}"
OPTS=(-o BatchMode=yes -o ConnectTimeout=10 -o StrictHostKeyChecking=yes -o UserKnownHostsFile=/var/lib/jenkins/.ssh/day05_known_hosts -o HostKeyAlgorithms=ssh-ed25519)
REMOTE="$(ssh "${OPTS[@]}" "$TARGET" 'mktemp -d /home/deploy/jenkins-deploy/cloudmart.XXXXXXXX')"
[[ "$REMOTE" =~ ^/home/deploy/jenkins-deploy/cloudmart[.][a-zA-Z0-9]+$ ]]
scp "${OPTS[@]}" cloudmart.tar.gz cloudmart.tar.gz.sha256 "$TARGET:$REMOTE/"
ssh "${OPTS[@]}" "$TARGET" "bash -s -- '$REMOTE'" < scripts/deploy.sh
'''
                }
            }
        }
        stage('Health Check') {
            when { allOf { branch 'main'; expression { env.CLOUDMART_DEPLOY_ENABLED == 'true' } } }
            steps { sh 'node scripts/health-check.js' }
        }
    }
}
