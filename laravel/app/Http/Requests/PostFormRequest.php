<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

abstract class PostFormRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'min:3', 'max:255'],
            'subtitle' => ['nullable', 'string', 'max:255'],
            'content' => ['required', 'string', 'min:10'],
            'header_image' => ['nullable', 'string', 'max:2048'],
            'category' => ['nullable', 'string', 'max:100'],
            'tags' => ['nullable', 'array', 'max:10'],
            'tags.*' => ['string', 'max:50'],
            'meta_title' => ['nullable', 'string', 'max:255'],
            'meta_description' => ['nullable', 'string', 'max:320'],
            'status' => ['nullable', 'string', 'in:draft,published,scheduled'],
            'published_at' => ['nullable', 'date'],
        ];
    }

    /**
     * Get custom validation messages in Bahasa Indonesia.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'title.required' => 'Judul artikel wajib diisi.',
            'title.min' => 'Judul artikel minimal 3 karakter.',
            'title.max' => 'Judul artikel maksimal 255 karakter.',
            'subtitle.max' => 'Subjudul maksimal 255 karakter.',
            'content.required' => 'Konten artikel wajib diisi.',
            'content.min' => 'Konten artikel minimal 10 karakter.',
            'header_image.string' => 'Gambar header harus berupa tautan yang valid.',
            'header_image.max' => 'Tautan gambar header terlalu panjang.',
            'category.max' => 'Kategori maksimal 100 karakter.',
            'tags.array' => 'Tag harus berupa daftar.',
            'tags.max' => 'Maksimal 10 tag per artikel.',
            'tags.*.string' => 'Setiap tag harus berupa teks.',
            'tags.*.max' => 'Setiap tag maksimal 50 karakter.',
            'meta_title.max' => 'Judul SEO maksimal 255 karakter.',
            'meta_description.max' => 'Deskripsi SEO maksimal 320 karakter.',
            'status.in' => 'Status artikel harus berupa draft, published, atau scheduled.',
            'published_at.date' => 'Tanggal publikasi harus berupa format tanggal yang valid.',
        ];
    }
}
