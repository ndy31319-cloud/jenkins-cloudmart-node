pipeline {
    agent any
    options {
        skipDefaultCheckout(true)
        disableConcurrentBuilds()
        disableRestartFromStage()
        skipStagesAfterUnstable()
        buildDiscarder(logRotator(numToKeepStr: '10'))
        timeout(time: 45, unit: 'MINUTES')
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
        stage('Docker Build') {
            steps {
                sh '''#!/bin/bash
set -euo pipefail
VERSION="$(node -p "require('./package.json').version")"
COMMIT="$(git rev-parse HEAD)"
IMAGE="cloudmart-node:v${VERSION}-${BRANCH_NAME}-${BUILD_NUMBER}-${COMMIT:0:12}"
printf '%s\\n' "$IMAGE" > image-ref.txt
docker build -t "$IMAGE" .
docker image inspect --format '{{.Id}}' "$IMAGE" > image-id.txt
'''
            }
        }
        stage('Container Test') {
            steps { sh 'bash scripts/container-test.sh "$(cat image-ref.txt)"' }
        }
        stage('ECR Push') {
            when { branch 'main' }
            steps {
                sh 'bash scripts/publish-ecr.sh'
                archiveArtifacts artifacts: 'image-ref.txt,image-id.txt,ecr-tag.txt,ecr-digest-ref.txt,dist/build-info.json,reports/junit.xml', fingerprint: true
            }
        }
        stage('ECS Deploy') {
            when { allOf { branch 'main'; expression { env.CLOUDMART_ECS_DEPLOY_ENABLED == 'true' } } }
            steps {
                sh 'bash scripts/ecs-deploy.sh'
                archiveArtifacts artifacts: 'ecs-taskdef-arn.txt,ecs-image.txt', fingerprint: true
            }
        }
        stage('Health Check') {
            when { allOf { branch 'main'; expression { env.CLOUDMART_ECS_DEPLOY_ENABLED == 'true' } } }
            steps { sh 'node scripts/health-check.js' }
        }
    }
}
