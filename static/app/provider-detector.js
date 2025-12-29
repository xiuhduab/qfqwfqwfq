// Provider 检测器模块

/**
 * Provider 检测结果接口
 * @typedef {Object} DetectionResult
 * @property {string|null} provider - 检测到的 Provider
 * @property {'high'|'medium'|'low'} confidence - 检测置信度
 * @property {'content'|'filename'|'manual'} method - 检测方法
 */

/**
 * Provider 检测器类
 */
class ProviderDetector {
    /**
     * Provider 类型常量
     */
    static PROVIDERS = {
        GEMINI: 'gemini',
        KIRO: 'kiro',
        QWEN: 'qwen',
        ANTIGRAVITY: 'antigravity'
    };
    
    /**
     * 基于文件内容的检测规则
     */
    static CONTENT_RULES = {
        gemini: (content) => {
            try {
                // 检查是否包含 Google OAuth 相关字段
                if (content.client_id && content.client_id.includes('googleusercontent.com')) {
                    return true;
                }
                
                // 检查是否为 authorized_user 类型
                if (content.type === 'authorized_user' && content.client_id) {
                    return true;
                }
                
                // 检查是否包含 Google 相关的 refresh_token
                if (content.refresh_token && content.client_id && 
                    (content.client_id.includes('google') || content.client_id.includes('apps.googleusercontent'))) {
                    return true;
                }
                
                return false;
            } catch (error) {
                return false;
            }
        },
        
        kiro: (content) => {
            try {
                // 检查 Kiro 特有的字段
                if (content.accessToken && content.expiresAt) {
                    return true;
                }
                
                // 检查 AWS SSO 相关字段
                if (content.startUrl && content.region && content.accessToken) {
                    return true;
                }
                
                // 检查是否包含 Kiro 特定的字段
                if (content.clientId && content.clientSecret && content.accessToken) {
                    return true;
                }
                
                return false;
            } catch (error) {
                return false;
            }
        },
        
        qwen: (content) => {
            try {
                // 检查 Qwen OAuth 相关字段
                if (content.access_token && content.refresh_token && content.expires_in) {
                    // 进一步检查是否包含 Qwen 特定字段
                    if (content.token_type || content.scope) {
                        return true;
                    }
                }
                
                // 检查是否包含 Qwen 特定的 API 端点
                if (content.api_endpoint && content.api_endpoint.includes('qwen')) {
                    return true;
                }
                
                return false;
            } catch (error) {
                return false;
            }
        },
        
        antigravity: (content) => {
            try {
                // 检查 Antigravity 相关字段
                if (content.client_id && content.client_id.includes('antigravity')) {
                    return true;
                }
                
                // 检查是否包含 Antigravity 特定的端点
                if (content.endpoint && content.endpoint.includes('antigravity')) {
                    return true;
                }
                
                // 检查是否为 Google OAuth 但包含 antigravity 相关信息
                if (content.type === 'authorized_user' && content.quota_project_id && 
                    content.quota_project_id.includes('antigravity')) {
                    return true;
                }
                
                return false;
            } catch (error) {
                return false;
            }
        }
    };
    
    /**
     * 基于文件名的检测规则
     */
    static FILENAME_RULES = {
        gemini: /gemini|google|gcp/i,
        kiro: /kiro|aws|sso/i,
        qwen: /qwen|tongyi/i,
        antigravity: /antigravity/i
    };
    
    /**
     * 从文件内容检测 Provider
     * @param {File} file - 要检测的文件
     * @returns {Promise<string|null>} - 检测到的 Provider，如果无法检测则返回 null
     */
    static async detectFromContent(file) {
        // 只检测 JSON 文件
        if (!file.name.toLowerCase().endsWith('.json')) {
            return null;
        }
        
        try {
            const text = await file.text();
            const content = JSON.parse(text);
            
            // 按优先级检测
            for (const [provider, rule] of Object.entries(this.CONTENT_RULES)) {
                if (rule(content)) {
                    return provider;
                }
            }
            
            return null;
        } catch (error) {
            console.warn('Failed to detect provider from content:', error);
            return null;
        }
    }
    
    /**
     * 从文件名检测 Provider
     * @param {string} filename - 文件名
     * @returns {string|null} - 检测到的 Provider，如果无法检测则返回 null
     */
    static detectFromFilename(filename) {
        if (!filename) {
            return null;
        }
        
        const lowerFilename = filename.toLowerCase();
        
        // 按优先级检测
        for (const [provider, pattern] of Object.entries(this.FILENAME_RULES)) {
            if (pattern.test(lowerFilename)) {
                return provider;
            }
        }
        
        return null;
    }
    
    /**
     * 综合检测 Provider
     * @param {File} file - 要检测的文件
     * @returns {Promise<DetectionResult>} - 检测结果
     */
    static async detect(file) {
        // 首先尝试从内容检测（高置信度）
        const contentProvider = await this.detectFromContent(file);
        if (contentProvider) {
            return {
                provider: contentProvider,
                confidence: 'high',
                method: 'content'
            };
        }
        
        // 然后尝试从文件名检测（中等置信度）
        const filenameProvider = this.detectFromFilename(file.name);
        if (filenameProvider) {
            return {
                provider: filenameProvider,
                confidence: 'medium',
                method: 'filename'
            };
        }
        
        // 无法检测，需要手动选择（低置信度）
        return {
            provider: null,
            confidence: 'low',
            method: 'manual'
        };
    }
    
    /**
     * 获取 Provider 的显示名称
     * @param {string} provider - Provider 标识
     * @returns {string} - 显示名称
     */
    static getProviderDisplayName(provider) {
        const displayNames = {
            gemini: 'Gemini',
            kiro: 'Kiro',
            qwen: 'Qwen',
            antigravity: 'Antigravity'
        };
        
        return displayNames[provider] || provider;
    }
    
    /**
     * 获取所有支持的 Provider 列表
     * @returns {Array<{value: string, label: string}>} - Provider 列表
     */
    static getSupportedProviders() {
        return [
            { value: 'gemini', label: 'Gemini' },
            { value: 'kiro', label: 'Kiro' },
            { value: 'qwen', label: 'Qwen' },
            { value: 'antigravity', label: 'Antigravity' }
        ];
    }
}

export { ProviderDetector };
