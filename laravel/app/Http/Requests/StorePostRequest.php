<?php

namespace App\Http\Requests;

class StorePostRequest extends PostFormRequest
{
    /**
     * Get the validation rules that apply to storing a newly created post.
     */
    public function rules(): array
    {
        return array_merge(parent::rules(), [
            'id' => ['nullable', 'uuid', 'unique:posts,id'],
        ]);
    }

    /**
     * Get custom validation messages in Bahasa Indonesia.
     */
    public function messages(): array
    {
        return array_merge(parent::messages(), [
            'id.uuid' => 'Format UUID artikel tidak valid.',
            'id.unique' => 'UUID artikel sudah digunakan.',
        ]);
    }
}
