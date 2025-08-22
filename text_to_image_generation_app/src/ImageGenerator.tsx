import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { toast } from "sonner";

export function ImageGenerator() {
  const [prompt, setPrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  
  const createGeneration = useMutation(api.images.createGeneration);
  const generations = useQuery(api.images.getUserGenerations) || [];

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!prompt.trim()) {
      toast.error("Please enter a prompt");
      return;
    }

    setIsGenerating(true);
    
    try {
      await createGeneration({ prompt: prompt.trim() });
      toast.success("Image generation started!");
      setPrompt("");
    } catch (error) {
      toast.error("Failed to start image generation");
      console.error(error);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Generation Form */}
      <div className="bg-white rounded-lg shadow-sm border p-6">
        <form onSubmit={handleGenerate} className="space-y-4">
          <div>
            <label htmlFor="prompt" className="block text-sm font-medium text-gray-700 mb-2">
              Describe the image you want to generate
            </label>
            <textarea
              id="prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="A serene mountain landscape at sunset with a crystal clear lake reflecting the orange and pink sky..."
              className="w-full px-4 py-3 rounded-lg border border-gray-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-shadow resize-none"
              rows={4}
              disabled={isGenerating}
            />
          </div>
          <button
            type="submit"
            disabled={isGenerating || !prompt.trim()}
            className="w-full px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isGenerating ? "Generating..." : "Generate Image"}
          </button>
        </form>
      </div>

      {/* Generated Images */}
      <div>
        <h2 className="text-2xl font-bold text-gray-900 mb-6">Your Generated Images</h2>
        
        {generations.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg border">
            <div className="text-gray-400 mb-4">
              <svg className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <p className="text-gray-500">No images generated yet. Create your first image above!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {generations.map((generation) => (
              <div key={generation._id} className="bg-white rounded-lg shadow-sm border overflow-hidden">
                <div className="aspect-square bg-gray-100 flex items-center justify-center">
                  {generation.status === "pending" && (
                    <div className="text-center">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
                      <p className="text-sm text-gray-500">Generating...</p>
                    </div>
                  )}
                  
                  {generation.status === "completed" && generation.imageUrl && (
                    <img
                      src={generation.imageUrl}
                      alt={generation.prompt}
                      className="w-full h-full object-cover"
                    />
                  )}
                  
                  {generation.status === "failed" && (
                    <div className="text-center text-red-500">
                      <svg className="mx-auto h-8 w-8 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <p className="text-sm">Generation failed</p>
                      {generation.error && (
                        <p className="text-xs text-gray-400 mt-1">{generation.error}</p>
                      )}
                    </div>
                  )}
                </div>
                
                <div className="p-4">
                  <p className="text-sm text-gray-600 line-clamp-3">{generation.prompt}</p>
                  <p className="text-xs text-gray-400 mt-2">
                    {new Date(generation._creationTime).toLocaleDateString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
