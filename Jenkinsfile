pipeline {
    agent any
    options {
        skipDefaultCheckout(true)
        disableConcurrentBuilds()
        disableRestartFromStage()
        skipStagesAfterUnstable()
        buildDiscarder(logRotator(numToKeepStr: '10'))
        timeout(time: 60, unit: 'MINUTES')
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
        stage('Test AI') {
            steps {
                sh 'python3.12 -m venv .venv && .venv/bin/python -m pip install -r ai_service/requirements-dev.txt'
                sh 'mkdir -p reports && cd ai_service && ../.venv/bin/python -m pytest -q --junitxml=../reports/ai-junit.xml'
            }
            post { always { script { if (fileExists('reports/ai-junit.xml')) { junit testResults: 'reports/ai-junit.xml' } } } }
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
        stage('AI Docker Build') {
            steps {
                sh '''#!/bin/bash
set -euo pipefail
COMMIT="$(git rev-parse HEAD)"
IMAGE="cloudmart-ai:v1.0.0-${BRANCH_NAME}-${BUILD_NUMBER}-${COMMIT:0:12}"
printf '%s\\n' "$IMAGE" > ai-image-ref.txt
docker build --build-arg GIT_COMMIT="$COMMIT" -t "$IMAGE" ai_service
docker image inspect --format '{{.Id}}' "$IMAGE" > ai-image-id.txt
'''
                sh 'bash scripts/ai-container-test.sh "$(cat ai-image-ref.txt)"'
            }
        }
        stage('ECR Push') {
            when { branch 'main' }
            steps {
                sh 'bash scripts/publish-ecr.sh'
                sh 'bash scripts/publish-ecr.sh cloudmart-ai ai-'
                archiveArtifacts artifacts: 'image-ref.txt,image-id.txt,ecr-tag.txt,ecr-digest-ref.txt,dist/build-info.json,reports/junit.xml,ai-image-ref.txt,ai-image-id.txt,ai-ecr-tag.txt,ai-ecr-digest-ref.txt,reports/ai-junit.xml', fingerprint: true
            }
        }
        stage('AI ECS Deploy') {
            when { allOf { branch 'main'; expression { env.CLOUDMART_AI_DEPLOY_ENABLED == 'true' } } }
            steps {
                sh 'bash scripts/ai-deploy.sh'
                archiveArtifacts artifacts: 'ai-ecs-taskdef-arn.txt,ai-ecs-image.txt', fingerprint: true
                sh 'node scripts/ai-health-check.js'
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
